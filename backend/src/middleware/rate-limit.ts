import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { config } from '../config';

const WINDOW_MS = 15 * 60 * 1000;
const AUTH_LIMIT = 10;
const API_LIMIT = 300;

// Сравнение за постоянное время, чтобы ключ нельзя было подобрать по времени ответа.
// Пустой ключ на сервере — не доверяем никому
const isInternalKeyValid = (received: string): boolean => {
  const expected = config.internalApiKey;
  if (!expected || !received) return false;

  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
};

// Браузер ходит в API через сервер Next.js, поэтому backend видит его IP, а не пользователя.
// Next пересылает IP пользователя в X-Client-IP вместе с общим секретом X-Internal-Key.
// Без верного секрета заголовок игнорируем: иначе лимит обходится подменой IP
const getForwardedClientIp = (req: Request): string | null => {
  if (!isInternalKeyValid(req.get('X-Internal-Key')?.trim() ?? '')) return null;

  const clientIp = req.get('X-Client-IP')?.trim() ?? '';
  return isIP(clientIp) ? clientIp : null;
};

// ipKeyGenerator объединяет IPv6-адреса одной подсети, иначе их легко перебирать
const getClientKey = (req: Request): string => {
  const clientIp = getForwardedClientIp(req) ?? req.ip ?? req.socket.remoteAddress ?? 'unknown';
  return ipKeyGenerator(clientIp);
};

const baseOptions = {
  windowMs: WINDOW_MS,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: getClientKey,
  message: { error: 'Too many requests, please try again later' },
} as const;

// Вход и регистрация: защита от перебора паролей
export const authLimiter = rateLimit({ ...baseOptions, limit: AUTH_LIMIT });

// Остальные запросы к API
export const apiLimiter = rateLimit({ ...baseOptions, limit: API_LIMIT });
