import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAction } from '@/actions/auth';
import { renderWithIntl } from '@/test-utils';
import enMessages from '../../../messages/en.json';
import Register from './Register';

vi.mock('@/actions/auth', () => ({ registerAction: vi.fn() }));

const registerActionMock = vi.mocked(registerAction);

type Labels = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  submit: string;
};

const RU_LABELS: Labels = {
  name: 'Имя',
  email: 'Email',
  password: 'Пароль',
  confirmPassword: 'Повторите пароль',
  submit: 'Зарегистрироваться',
};

const EN_LABELS: Labels = {
  name: 'Name',
  email: 'Email',
  password: 'Password',
  confirmPassword: 'Repeat password',
  submit: 'Sign up',
};

const fillAndSubmit = async (labels: Labels) => {
  const user = userEvent.setup();

  await user.type(screen.getByLabelText(labels.name), 'ZZ Test User');
  await user.type(screen.getByLabelText(labels.email), 'zz-user@example.com');
  await user.type(screen.getByLabelText(labels.password), 'secret123');
  await user.type(screen.getByLabelText(labels.confirmPassword), 'secret123');
  await user.click(screen.getByRole('button', { name: labels.submit }));
};

describe('Register', () => {
  beforeEach(() => {
    registerActionMock.mockReset();
  });

  it('shows the "email taken" error', async () => {
    registerActionMock.mockResolvedValue('emailTaken');
    renderWithIntl(<Register />);

    await fillAndSubmit(RU_LABELS);

    expect(await screen.findByText('Этот email уже зарегистрирован')).toBeInTheDocument();
    expect(registerActionMock).toHaveBeenCalledWith(
      'ZZ Test User',
      'zz-user@example.com',
      'secret123',
    );
  });

  it('shows the translated "too many requests" error in Russian', async () => {
    registerActionMock.mockResolvedValue('tooManyRequests');
    renderWithIntl(<Register />);

    await fillAndSubmit(RU_LABELS);

    expect(await screen.findByText('Слишком много попыток. Попробуйте позже')).toBeInTheDocument();
    expect(screen.queryByText('Не удалось зарегистрироваться')).not.toBeInTheDocument();
  });

  it('shows the translated "too many requests" error in English', async () => {
    registerActionMock.mockResolvedValue('tooManyRequests');
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <Register />
      </NextIntlClientProvider>,
    );

    await fillAndSubmit(EN_LABELS);

    expect(
      await screen.findByText('Too many attempts. Please try again later'),
    ).toBeInTheDocument();
  });

  it('shows the generic error for other failures', async () => {
    registerActionMock.mockResolvedValue('unknown');
    renderWithIntl(<Register />);

    await fillAndSubmit(RU_LABELS);

    expect(await screen.findByText('Не удалось зарегистрироваться')).toBeInTheDocument();
  });
});
