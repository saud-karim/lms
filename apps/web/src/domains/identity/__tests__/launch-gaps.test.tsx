import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { API_BASE } from '@/app/api/client';
import { USERS } from '@/mocks/db';
import { MOCK_OTP } from '@/mocks/launch-handlers';
import { server } from '@/mocks/server';
import { renderApp } from '@/test/renderApp';

// AuthContext dedupes the session restore for 1s per page load; let it expire between tests of this file.
beforeEach(() => new Promise((r) => { setTimeout(r, 1100); }));

const signInAs = (role: 'teacher' | 'student' | 'parent') => sessionStorage.setItem('hessa-mock-session', role);

describe('forgot password (OTP, 2 steps)', () => {
  it('requests a code, resets the password, then signs in with the new one', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'نسيت كلمة السر؟' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'ابعت الكود' }));
    await user.type(await within(dialog).findByLabelText('الكود'), MOCK_OTP);
    await user.type(within(dialog).getByLabelText('كلمة السر الجديدة'), 'new-pass-1');
    await user.type(within(dialog).getByLabelText('أكّد كلمة السر الجديدة'), 'new-pass-1');
    await user.click(within(dialog).getByRole('button', { name: 'غيّر كلمة السر' }));
    expect(await screen.findByText('كلمة السر اتغيّرت، ادخل بالجديدة')).toBeInTheDocument();
    await user.type(screen.getByLabelText('كلمة السر'), 'new-pass-1');
    await user.click(screen.getByRole('button', { name: 'ادخل' }));
    expect(await screen.findByRole('heading', { level: 1, name: /يا أستاذ أحمد/ })).toBeInTheDocument();
  });

  it('shows the API error for a wrong code and stays on step 2', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'نسيت كلمة السر؟' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'ابعت الكود' }));
    await user.type(await within(dialog).findByLabelText('الكود'), '000000');
    await user.type(within(dialog).getByLabelText('كلمة السر الجديدة'), 'new-pass-1');
    await user.type(within(dialog).getByLabelText('أكّد كلمة السر الجديدة'), 'new-pass-1');
    await user.click(within(dialog).getByRole('button', { name: 'غيّر كلمة السر' }));
    expect(await within(dialog).findByText('الكود غير صحيح أو انتهت صلاحيته')).toBeInTheDocument();
  });

  it('validates the phone with the shared Arabic messages before calling the API', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'نسيت كلمة السر؟' }));
    const dialog = await screen.findByRole('dialog');
    const phone = within(dialog).getByLabelText('رقم الموبايل');
    await user.clear(phone);
    await user.type(phone, '123');
    await user.click(within(dialog).getByRole('button', { name: 'ابعت الكود' }));
    expect(await within(dialog).findByText('رقم موبايل مصري من 11 رقم')).toBeInTheDocument();
  });
});

describe('forced password change on first login', () => {
  it('sends a flagged user to the change-password screen and lets them in after changing it', async () => {
    let flagged = true;
    const me = () => ({ ...USERS.student, mustChangePassword: flagged });
    server.use(
      http.post(API_BASE + '/auth/refresh', () => HttpResponse.json({ accessToken: `mock.student.${Date.now()}`, user: me() })),
      http.post(API_BASE + '/auth/change-password', () => { flagged = false; return new HttpResponse(null, { status: 204 }); }),
    );
    signInAs('student');
    const user = userEvent.setup();
    renderApp('/s/courses');
    expect(await screen.findByRole('heading', { level: 1, name: 'اختار كلمة سر جديدة' }, { timeout: 4000 })).toBeInTheDocument();
    await user.type(screen.getByLabelText('كلمة السر الحالية (رقم موبايلك)'), USERS.student.phone);
    await user.type(screen.getByLabelText('كلمة السر الجديدة'), 'my-own-pass');
    await user.type(screen.getByLabelText('أكّد كلمة السر الجديدة'), 'my-own-pass');
    await user.click(screen.getByRole('button', { name: 'احفظ وكمّل' }));
    expect(await screen.findByText('تمام، كلمة السر الجديدة اتحفظت')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'اختار كلمة سر جديدة' })).not.toBeInTheDocument();
  });

  it('does not show the screen to users without the flag', async () => {
    signInAs('student');
    renderApp('/change-password');
    expect(await screen.findByRole('heading', { level: 1 })).not.toHaveTextContent('اختار كلمة سر جديدة');
  });
});

describe('teacher CRUD screens', () => {
  it('blocks deleting a course with students and offers archive instead', async () => {
    signInAs('teacher');
    const user = userEvent.setup();
    renderApp('/t/courses/org');
    await user.click(await screen.findByRole('tab', { name: 'الإعدادات' }, { timeout: 5000 }));
    await user.click(await screen.findByRole('button', { name: 'امسح الكورس' }));
    await user.click(screen.getByRole('button', { name: 'متأكد؟ امسح نهائيًا' }));
    expect(await screen.findByText(/مينفعش يتمسح، أرشفه بدل كده/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'أرشف الكورس' }));
    expect(await screen.findByRole('button', { name: 'رجّعه من الأرشيف' })).toBeInTheDocument();
  });

  it('links a parent from the student sheet and shows call/message actions', async () => {
    signInAs('teacher');
    const user = userEvent.setup();
    renderApp('/t/students');
    await user.click((await screen.findAllByRole('button', { name: /يوسف محمود/ }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('tab', { name: 'البيانات' }));
    await user.click(within(dialog).getByRole('button', { name: 'فك الربط' }));
    await user.type(await within(dialog).findByLabelText('موبايل ولي الأمر'), '01223334445');
    await user.click(within(dialog).getByRole('button', { name: 'اربط ولي الأمر' }));
    expect(await within(dialog).findByText('01223334445')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /اتصل/ })).toHaveAttribute('href', 'tel:01223334445');
  });

  it('meeting chat shows an empty state instead of fake messages', async () => {
    signInAs('teacher');
    renderApp('/t/live/lv-1/meeting');
    expect(await screen.findByText('الشات جوه جوجل ميت', undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText('مساء الخير يا مستر')).not.toBeInTheDocument();
  });
});
