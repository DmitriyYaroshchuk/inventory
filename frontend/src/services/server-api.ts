import { headers } from 'next/headers';
import { API_URL } from '@/services/api';
import type { OrderDetails, OrderSummary, Product, ProductGroup, UserListItem } from '@/types';

// IP пользователя из входящего запроса: первое значение X-Forwarded-For, запасной X-Real-IP
const getClientIp = (incoming: Headers): string | null => {
  const forwardedFor = incoming.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwardedFor || incoming.get('x-real-ip')?.trim() || null;
};

// Backend видит IP сервера Next, а не пользователя. Чтобы лимит запросов считался по
// пользователю, пересылаем его IP вместе с общим секретом (только серверная переменная)
const setClientIpHeaders = async (outgoing: Headers) => {
  const internalKey = process.env.INTERNAL_API_KEY?.trim();
  if (!internalKey) return;

  const clientIp = getClientIp(await headers());
  if (!clientIp) return;

  outgoing.set('X-Client-IP', clientIp);
  outgoing.set('X-Internal-Key', internalKey);
};

const buildHeaders = async (token?: string | null, hasBody = false) => {
  const outgoing = new Headers();
  if (token) outgoing.set('Authorization', `Bearer ${token}`);
  if (hasBody) outgoing.set('Content-Type', 'application/json');
  await setClientIpHeaders(outgoing);
  return outgoing;
};

export const apiGet = async <T>(path: string, token?: string | null): Promise<T> => {
  const response = await fetch(`${API_URL}/api${path}`, {
    cache: 'no-store',
    headers: await buildHeaders(token),
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${path}`);
  }

  return response.json();
};

type SendOptions = {
  method: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
};

export const apiSend = async (path: string, { method, body, token }: SendOptions) => {
  return fetch(`${API_URL}/api${path}`, {
    method,
    cache: 'no-store',
    headers: await buildHeaders(token, body !== undefined),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
};

const withQuery = (path: string, query: Record<string, string | undefined>) => {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value) {
      params.set(key, value);
    }
  }

  const queryString = params.toString();
  return queryString ? `${path}?${queryString}` : path;
};

export const fetchProducts = (type?: string, q?: string) => {
  return apiGet<Product[]>(withQuery('/products', { type, q }));
};

export const fetchProductsTypes = () => {
  return apiGet<string[]>('/products/types');
};

export const fetchProductGroups = () => {
  return apiGet<ProductGroup[]>('/products/groups');
};

export const fetchOrders = (q?: string) => {
  return apiGet<OrderSummary[]>(withQuery('/orders', { q }));
};

export const fetchOrder = (id: number) => {
  return apiGet<OrderDetails>(`/orders/${id}`);
};

export const fetchUsers = (token: string | null, q?: string) => {
  return apiGet<UserListItem[]>(withQuery('/users', { q }), token);
};
