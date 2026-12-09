import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { headers } from 'next/headers';
import { apiGet, apiSend } from './server-api';

vi.mock('next/headers', () => ({ headers: vi.fn() }));

const headersMock = vi.mocked(headers);
const fetchMock = vi.fn();

const TEST_KEY = 'zz-test-internal-key';

const mockIncomingHeaders = (init: Record<string, string>) => {
  headersMock.mockResolvedValue(new Headers(init) as Awaited<ReturnType<typeof headers>>);
};

const getSentHeaders = (): Headers => fetchMock.mock.calls[0][1].headers;

describe('server-api client IP forwarding', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    headersMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('sends the first X-Forwarded-For value and the internal key', async () => {
    vi.stubEnv('INTERNAL_API_KEY', TEST_KEY);
    mockIncomingHeaders({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1', 'x-real-ip': '10.0.0.2' });

    await apiGet('/orders');

    const sent = getSentHeaders();
    expect(sent.get('X-Client-IP')).toBe('203.0.113.7');
    expect(sent.get('X-Internal-Key')).toBe(TEST_KEY);
  });

  it('falls back to X-Real-IP in apiSend', async () => {
    vi.stubEnv('INTERNAL_API_KEY', TEST_KEY);
    mockIncomingHeaders({ 'x-real-ip': '198.51.100.4' });

    await apiSend('/auth/login', { method: 'POST', body: { email: 'a@b.c', password: 'x' } });

    const sent = getSentHeaders();
    expect(sent.get('X-Client-IP')).toBe('198.51.100.4');
    expect(sent.get('X-Internal-Key')).toBe(TEST_KEY);
    expect(sent.get('Content-Type')).toBe('application/json');
  });

  it('sends nothing extra when the internal key is not set', async () => {
    vi.stubEnv('INTERNAL_API_KEY', '');
    mockIncomingHeaders({ 'x-forwarded-for': '203.0.113.7' });

    await apiGet('/orders', 'token');

    const sent = getSentHeaders();
    expect(sent.has('X-Client-IP')).toBe(false);
    expect(sent.has('X-Internal-Key')).toBe(false);
    expect(sent.get('Authorization')).toBe('Bearer token');
    expect(headersMock).not.toHaveBeenCalled();
  });

  it('sends nothing extra when the client IP is unknown', async () => {
    vi.stubEnv('INTERNAL_API_KEY', TEST_KEY);
    mockIncomingHeaders({});

    await apiGet('/orders');

    const sent = getSentHeaders();
    expect(sent.has('X-Client-IP')).toBe(false);
    expect(sent.has('X-Internal-Key')).toBe(false);
  });
});
