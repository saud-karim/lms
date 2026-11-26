import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '@/mocks/db';
import { renderApp } from '@/test/renderApp';
import { completeSandbox } from '../api/billing';

const redirects: string[] = [];
vi.mock('../api/billing', async (orig) => ({ ...(await orig<typeof import('../api/billing')>()), goToCheckout: (url: string) => { redirects.push(url); } }));

const signInAs = (role: 'student' | 'parent') => sessionStorage.setItem('hessa-mock-session', role);
const intentOf = (url: string) => new URL(url).searchParams.get('intent')!;

describe('online payments (parent)', () => {
  beforeEach(() => { redirects.length = 0; });

  it('parent starts a due checkout; a failed sandbox payment shows failure and keeps the due', async () => {
    signInAs('parent');
    const dues = db.current.dues.length;
    const user = userEvent.setup();
    renderApp('/p/payments');
    const payBtn = (await screen.findAllByRole('button', { name: 'ادفع' }, { timeout: 4000 }))[0]!;
    await user.click(payBtn);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /ادفع أونلاين/ }));
    await vi.waitFor(() => expect(redirects).toHaveLength(1));
    await completeSandbox(intentOf(redirects[0]!), false);
    expect(db.current.dues.length).toBe(dues);
    renderApp(`/p/payment-result?intent=${intentOf(redirects[0]!)}`);
    expect(await screen.findByText('الدفع ما كملش')).toBeInTheDocument();
  });
});
