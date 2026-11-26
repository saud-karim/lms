import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '@/mocks/db';
import { renderApp } from '@/test/renderApp';

const signInAs = (role: 'teacher' | 'student' | 'parent') => sessionStorage.setItem('hessa-mock-session', role);

describe('student store', () => {
  beforeEach(() => signInAs('student'));

  it('buys a course with the wallet and it leaves the store', async () => {
    const user = userEvent.setup();
    renderApp('/s/store');
    await user.click(await screen.findByRole('button', { name: /الكيمياء التحليلية/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /اشتركي بـ/ }));
    expect(await screen.findByText(/اشتركتي، رصيدك دلوقتي/)).toBeInTheDocument();
    expect(db.current.enrolled).toContain('ana');
    expect(db.current.wallet.balancePiastres).toBe(65_000 - 35_000);
  });

  it('blocks the purchase when the balance is not enough', async () => {
    db.current.wallet.balancePiastres = 10_000;
    const user = userEvent.setup();
    renderApp('/s/store');
    await user.click(await screen.findByRole('button', { name: /الكيمياء التحليلية/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('status')).toHaveTextContent('رصيدك مش كفاية');
    expect(within(dialog).queryByRole('button', { name: /اشتركي بـ/ })).not.toBeInTheDocument();
    expect(db.current.enrolled).not.toContain('ana');
  });
});

describe('settings: change password', () => {
  beforeEach(() => signInAs('student'));

  it('shows the API error for a wrong current password', async () => {
    const user = userEvent.setup();
    renderApp('/s/settings');
    await user.type(await screen.findByLabelText('كلمة السر الحالية'), 'not-it');
    await user.type(screen.getByLabelText('كلمة السر الجديدة'), 'newpass1');
    await user.type(screen.getByLabelText('أكّد كلمة السر الجديدة'), 'newpass1');
    await user.click(screen.getByRole('button', { name: 'غيّر كلمة السر' }));
    expect(await screen.findByText('كلمة السر الحالية مش صحيحة')).toBeInTheDocument();
    expect(db.current.passwords.size).toBe(0);
  });
});

describe('homework', () => {
  beforeEach(() => signInAs('student'));

  it('a student submits an open homework', async () => {
    const user = userEvent.setup();
    renderApp('/s/homework');
    const row = (await screen.findByText('واجب الألكينات')).closest('.hw') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'سلّمي' }));
    await user.type(await screen.findByLabelText('الحل'), 'الحل هنا');
    await user.click(screen.getByRole('button', { name: 'سلّمي الواجب' }));
    expect(await screen.findByText('الواجب اتسلّم')).toBeInTheDocument();
    expect(db.current.homework.find((h) => h.id === 'hw1')!.submittedBy.has('st-2')).toBe(true);
  });
});
