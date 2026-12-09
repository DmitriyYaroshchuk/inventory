import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loginAction } from '@/actions/auth';
import { renderWithIntl } from '@/test-utils';
import enMessages from '../../../messages/en.json';
import Login from './Login';

vi.mock('@/actions/auth', () => ({ loginAction: vi.fn() }));

const loginActionMock = vi.mocked(loginAction);

const fillAndSubmit = async (emailLabel: string, passwordLabel: string, buttonName: string) => {
  const user = userEvent.setup();

  await user.type(screen.getByLabelText(emailLabel), 'zz-user@example.com');
  await user.type(screen.getByLabelText(passwordLabel), 'secret123');
  await user.click(screen.getByRole('button', { name: buttonName }));
};

describe('Login', () => {
  beforeEach(() => {
    loginActionMock.mockReset();
  });

  it('shows the invalid credentials error', async () => {
    loginActionMock.mockResolvedValue('invalidCredentials');
    renderWithIntl(<Login />);

    await fillAndSubmit('Email', 'Пароль', 'Войти');

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();
    expect(loginActionMock).toHaveBeenCalledWith('zz-user@example.com', 'secret123');
  });

  it('shows the invalid credentials text for other errors', async () => {
    loginActionMock.mockResolvedValue('unknown');
    renderWithIntl(<Login />);

    await fillAndSubmit('Email', 'Пароль', 'Войти');

    expect(await screen.findByText('Неверный email или пароль')).toBeInTheDocument();
  });

  it('shows the translated "too many requests" error in Russian', async () => {
    loginActionMock.mockResolvedValue('tooManyRequests');
    renderWithIntl(<Login />);

    await fillAndSubmit('Email', 'Пароль', 'Войти');

    expect(await screen.findByText('Слишком много попыток. Попробуйте позже')).toBeInTheDocument();
    expect(screen.queryByText('Неверный email или пароль')).not.toBeInTheDocument();
  });

  it('shows the translated "too many requests" error in English', async () => {
    loginActionMock.mockResolvedValue('tooManyRequests');
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <Login />
      </NextIntlClientProvider>,
    );

    await fillAndSubmit('Email', 'Password', 'Sign in');

    expect(
      await screen.findByText('Too many attempts. Please try again later'),
    ).toBeInTheDocument();
  });

  it('does not call the action when the form is invalid', async () => {
    const user = userEvent.setup();
    renderWithIntl(<Login />);

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(loginActionMock).not.toHaveBeenCalled();
  });
});
