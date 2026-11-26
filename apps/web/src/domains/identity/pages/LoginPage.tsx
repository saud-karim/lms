import { useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, GraduationCap, Hand, HeartHandshake, Loader2, Moon, Presentation, Sun, Video } from 'lucide-react';
import { ForgotPasswordRequest, LoginRequest, ResetPasswordRequest, type DemoLoginRequest } from '@hessa/contracts';
import { homeOf, useAuth } from '@/app/auth/AuthContext';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { useTheme } from '@/app/shell/theme';
import { Button, Field, IconButton, Sheet, useToast } from '@/shared/ui';
import { useForgotPassword, useResetPassword } from '../api/account';

const GREET: Record<DemoLoginRequest['role'], string> = { teacher: 'أهلاً يا أستاذ أحمد', student: 'أهلاً يا مريم', parent: 'أهلاً يا أستاذ خالد' };

export function LoginPage() {
  const { login, demo } = useAuth();
  const go = useGo();
  const toast = useToast();
  const { dark, toggle } = useTheme();
  const [phone, setPhone] = useState('01001234567');
  const [password, setPassword] = useState('demo123');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = LoginRequest.safeParse({ phone: phone.trim(), password });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'البيانات مش مظبوطة'); return; }
    setError(null); setBusy('form');
    try {
      const u = await login(parsed.data);
      go(homeOf(u));
      toast('أهلاً يا ' + u.name.replace(/^أ\/\s*/, ''), { icon: Hand });
    } catch (err) {
      setError(err instanceof HttpError ? err.body.message : 'مش قادرين نوصل للسيرفر، جرّب تاني');
    } finally { setBusy(null); }
  };
  const tryAs = async (role: DemoLoginRequest['role']) => {
    setBusy(role);
    try { const u = await demo(role); go(homeOf(u)); toast(GREET[role], { icon: Hand }); }
    catch { setError('الديمو مش متاح دلوقتي'); }
    finally { setBusy(null); }
  };

  return (
    <div id="app" dir="rtl" lang="ar">
      <main id="main">
        <div className="enter">
          <div className="login in">
            <section className="login-art on-dark" aria-label="عن حصّة">
              <span className="orbit" aria-hidden />
              <div className="logo" style={{ color: '#fff', position: 'relative', zIndex: 1 }}>
                <span className="logo-mark" style={{ background: '#fff' }}><span style={{ color: 'var(--royal)' }}>ح</span></span>حصّة
              </div>
              <div style={{ margin: '40px 0' }}>
                <h1>سنترك كله في تطبيق واحد.</h1>
                <p>الكورسات، اللايفات، الامتحانات، الحضور والفلوس. من غير شيتات إكسل ولا جروبات واتساب.</p>
              </div>
              <div className="floatc">
                <div className="fc"><span className="chip c-mint"><Check aria-hidden />اتدفع</span>رنا شريف دفعت 450 ج</div>
                <div className="fc" style={{ marginInlineStart: 40 }}><span className="chip c-saffron"><Video aria-hidden />لايف</span>214 طالب مستنيين 7م</div>
              </div>
              <span className="sunball" aria-hidden /><span className="mintsq" aria-hidden />
            </section>
            <section className="login-form">
              <div className="in">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                  <IconButton label="تغيير الوضع" icon={dark ? Sun : Moon} onClick={toggle} />
                </div>
                <h2>أهلاً بيك</h2>
                <p className="muted" style={{ marginBottom: 24 }}>ادخل برقم موبايلك</p>
                <form className="form" onSubmit={submit} noValidate aria-describedby={error ? 'lgPw-err' : undefined}>
                  <Field id="lgId" label="رقم الموبايل">
                    <input id="lgId" autoComplete="username" inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!error} />
                  </Field>
                  <Field id="lgPw" label="كلمة السر" error={error}>
                    <div className="pw">
                      <input id="lgPw" type={show ? 'text' : 'password'} autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} />
                      <IconButton label={show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'} icon={show ? EyeOff : Eye} onClick={() => setShow((s) => !s)} />
                    </div>
                  </Field>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: -6 }}>
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, minHeight: 44 }}>
                      <input type="checkbox" defaultChecked style={{ width: 18, height: 18, accentColor: 'var(--royal)' }} />افتكرني
                    </label>
                    <button type="button" className="link-btn" onClick={() => setForgot(true)}>نسيت كلمة السر؟</button>
                  </div>
                  <Button type="submit" variant="royal" block style={{ minHeight: 52, fontSize: 16 }} disabled={!!busy}>
                    {busy === 'form' ? <><Loader2 className="spin" aria-hidden />بندخّلك...</> : 'ادخل'}
                  </Button>
                </form>
                <div className="divider">أو جرّب الديمو كـ</div>
                <div className="try">
                  <button type="button" className="tt btn" onClick={() => void tryAs('teacher')} disabled={!!busy}><Presentation aria-hidden /><span>مدرس<small>أ/ أحمد سامي</small></span></button>
                  <button type="button" className="ts btn" onClick={() => void tryAs('student')} disabled={!!busy}><GraduationCap aria-hidden /><span>طالب<small>مريم خالد</small></span></button>
                  <button type="button" className="tp btn" onClick={() => void tryAs('parent')} disabled={!!busy}><HeartHandshake aria-hidden /><span>ولي أمر<small>خالد عبد الرحمن</small></span></button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Sheet open={forgot} onClose={() => setForgot(false)} title="نسيت كلمة السر">
        {forgot && <ForgotFlow initialPhone={phone} onDone={(p) => { setForgot(false); setPhone(p); setPassword(''); toast('كلمة السر اتغيّرت، ادخل بالجديدة', { icon: Check }); }} />}
      </Sheet>
    </div>
  );
}

/** Step 1: phone → SMS code (the API answers the same whether or not the phone exists). Step 2: code + new password. */
function ForgotFlow({ initialPhone, onDone }: { initialPhone: string; onDone: (phone: string) => void }) {
  const forgot = useForgotPassword();
  const reset = useResetPassword();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState(initialPhone);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [sentAt, setSentAt] = useState(0);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const parsed = ForgotPasswordRequest.safeParse({ phone: phone.trim() });
    if (!parsed.success) { setErrs({ phone: parsed.error.issues[0]?.message ?? 'رقم غير صالح' }); return; }
    setErrs({});
    try { await forgot.mutateAsync(parsed.data); setSentAt(Date.now()); setStep('code'); }
    catch (x) { setErrs({ phone: x instanceof HttpError ? x.body.message : 'مش قادرين نوصل للسيرفر، جرّب تاني' }); }
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = ResetPasswordRequest.safeParse({ phone: phone.trim(), code: String(f.get('code') ?? '').trim(), newPassword: String(f.get('newPassword') ?? '') });
    const next: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) next[String(i.path[0])] ??= i.message;
    if (parsed.success && parsed.data.newPassword !== String(f.get('confirm') ?? '')) next.confirm = 'التأكيد مش زي كلمة السر الجديدة';
    setErrs(next);
    if (!parsed.success || Object.keys(next).length) return;
    try { await reset.mutateAsync(parsed.data); onDone(parsed.data.phone); }
    catch (x) { setErrs({ code: x instanceof HttpError ? x.body.message : 'مقدرناش نغيّر كلمة السر' }); }
  };

  if (step === 'phone') {
    return (
      <form key="phone" className="form" onSubmit={(e) => void send(e)} noValidate aria-label="طلب كود الاستعادة">
        <p className="muted">هنبعتلك كود من 6 أرقام على الموبايل تعمل بيه كلمة سر جديدة.</p>
        <Field id="fgP" label="رقم الموبايل" error={errs.phone}>
          <input id="fgP" dir="ltr" inputMode="tel" autoComplete="username" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errs.phone} />
        </Field>
        <Button type="submit" variant="royal" disabled={forgot.isPending}>{forgot.isPending ? 'بنبعت...' : 'ابعت الكود'}</Button>
      </form>
    );
  }
  const canResend = Date.now() - sentAt > 60_000;
  return (
    <form key="code" className="form" onSubmit={(e) => void submit(e)} noValidate aria-label="كلمة سر جديدة">
      <p className="muted">لو الرقم <span className="ltr">{phone}</span> متسجّل عندنا هيوصلك كود خلال دقيقة. الكود صالح 10 دقايق.</p>
      <Field id="fgC" label="الكود" error={errs.code}>
        <input id="fgC" name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-invalid={!!errs.code} />
      </Field>
      <Field id="fgN" label="كلمة السر الجديدة" error={errs.newPassword}>
        <input id="fgN" name="newPassword" type="password" dir="ltr" autoComplete="new-password" aria-invalid={!!errs.newPassword} />
      </Field>
      <Field id="fgK" label="أكّد كلمة السر الجديدة" error={errs.confirm}>
        <input id="fgK" name="confirm" type="password" dir="ltr" autoComplete="new-password" aria-invalid={!!errs.confirm} />
      </Field>
      <Button type="submit" variant="royal" disabled={reset.isPending}>غيّر كلمة السر</Button>
      <button type="button" className="link-btn" disabled={!canResend || forgot.isPending} onClick={() => void send()}>
        {canResend ? 'ابعت الكود تاني' : 'تقدر تطلب كود تاني بعد دقيقة'}
      </button>
    </form>
  );
}
