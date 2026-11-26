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

describe('online payments (student)', () => {
  beforeEach(() => { redirects.length = 0; });

  it('student tops up online: checkout → sandbox success → result page → wallet credited', async () => {
    signInAs('student');
    const before = db.current.wallet.balancePiastres;
    const user = userEvent.setup();
    renderApp('/s/wallet');
    await user.click(await screen.findByRole('button', { name: 'ادفع أونلاين' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /500/ }));
    await user.click(within(dialog).getByRole('radio', { name: /فوري/ }));
    await user.click(within(dialog).getByRole('button', { name: /ادفع أونلاين/ }));
    await vi.waitFor(() => expect(redirects).toHaveLength(1));
    expect(redirects[0]).toContain('/pay/sandbox?intent=');

    await completeSandbox(intentOf(redirects[0]!), true);
    expect(db.current.wallet.balancePiastres).toBe(before + 50_000);
    renderApp(`/s/payment-result?intent=${intentOf(redirects[0]!)}`);
    expect(await screen.findAllByText(/اتدفع/)).not.toHaveLength(0);
  });
});
