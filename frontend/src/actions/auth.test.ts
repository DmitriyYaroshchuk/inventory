import { beforeEach, describe, expect, it, vi } from 'vitest';
import { redirect } from 'next/navigation';
import { setAuthToken } from '@/lib/auth';
import { apiSend } from '@/services/server-api';
import { loginAction, registerAction } from './auth';

vi.mock('@/services/server-api', () => ({ apiSend: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth', () => ({ setAuthToken: vi.fn(), deleteAuthToken: vi.fn() }));

const apiSendMock = vi.mocked(apiSend);
const redirectMock = vi.mocked(redirect);
const setAuthTokenMock = vi.mocked(setAuthToken);

const respondWith = (status: number, body: unknown = { error: 'error' }) => {
  apiSendMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
};

describe('loginAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns "tooManyRequests" on 429', async () => {
    respondWith(429);

    await expect(loginAction('zz-user@example.com', 'secret123')).resolves.toBe('tooManyRequests');
    expect(setAuthTokenMock).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('returns "invalidCredentials" on 401', async () => {
    respondWith(401);

    await expect(loginAction('zz-user@example.com', 'wrong')).resolves.toBe('invalidCredentials');
  });

  it('returns "unknown" on other errors', async () => {
    respondWith(500);

    await expect(loginAction('zz-user@example.com', 'secret123')).resolves.toBe('unknown');
  });

  it('saves the token and redirects on success', async () => {
    respondWith(200, { token: 'zz-token', user: {} });

    await loginAction('zz-user@example.com', 'secret123');

    expect(apiSendMock).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'zz-user@example.com', password: 'secret123' },
    });
    expect(setAuthTokenMock).toHaveBeenCalledWith('zz-token');
    expect(redirectMock).toHaveBeenCalledWith('/orders');
  });
});

describe('registerAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns "tooManyRequests" on 429', async () => {
    respondWith(429);

    await expect(registerAction('ZZ Test', 'zz-user@example.com', 'secret123')).resolves.toBe(
      'tooManyRequests',
    );
    expect(setAuthTokenMock).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('returns "emailTaken" on 409', async () => {
    respondWith(409);

    await expect(registerAction('ZZ Test', 'zz-user@example.com', 'secret123')).resolves.toBe(
      'emailTaken',
    );
  });

  it('returns "unknown" on other errors', async () => {
    respondWith(400);

    await expect(registerAction('ZZ Test', 'zz-user@example.com', 'secret123')).resolves.toBe(
      'unknown',
    );
  });

  it('saves the token and redirects on success', async () => {
    respondWith(201, { token: 'zz-token', user: {} });

    await registerAction('ZZ Test', 'zz-user@example.com', 'secret123');

    expect(setAuthTokenMock).toHaveBeenCalledWith('zz-token');
    expect(redirectMock).toHaveBeenCalledWith('/orders');
  });
});
