import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/renderApp';

describe('login flow', () => {
  it('signs a teacher in with phone + password and lands on the dashboard', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'ادخل' }));
    expect(await screen.findByRole('heading', { level: 1, name: /يا أستاذ أحمد/ })).toBeInTheDocument();
    expect(screen.getByText(/إيراد نوفمبر/)).toBeInTheDocument();
  });

  it('shows the API error for a wrong password and stays on the form', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    const pw = await screen.findByLabelText('كلمة السر');
    await user.clear(pw);
    await user.type(pw, 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'ادخل' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('رقم الموبايل أو كلمة السر مش مظبوطين');
    expect(screen.getByRole('button', { name: 'ادخل' })).toBeInTheDocument();
  });

  it('validates the Egyptian phone format before calling the API', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    const phone = await screen.findByLabelText('رقم الموبايل');
    await user.clear(phone);
    await user.type(phone, '12345');
    await user.click(screen.getByRole('button', { name: 'ادخل' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('رقم موبايل مصري من 11 رقم');
  });

  it('demo login as parent opens the weekly report of the first child', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: /ولي أمر/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'تقرير مريم الأسبوعي' })).toBeInTheDocument();
  });

  it('redirects anonymous deep links to the login page', async () => {
    renderApp('/t/money');
    expect(await screen.findByRole('button', { name: 'ادخل' })).toBeInTheDocument();
  });
});
