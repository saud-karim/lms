import { useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, GraduationCap, Hand, HeartHandshake, Loader2, Moon, Presentation, Sun, Video } from 'lucide-react';
import { LoginRequest, type DemoLoginRequest } from '@hessa/contracts';
import { homeOf, useAuth } from '@/app/auth/AuthContext';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { useTheme } from '@/app/shell/theme';
import { Button, Field, IconButton, Sheet, useToast } from '@/shared/ui';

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
        <form className="form" onSubmit={(e) => { e.preventDefault(); setForgot(false); toast('هيوصلك كود على الموبايل خلال دقيقة', { icon: Check }); }}>
          <p className="muted">هنبعتلك كود على الموبايل تعمل بيه كلمة سر جديدة.</p>
          <Field id="fgP" label="رقم الموبايل"><input id="fgP" dir="ltr" inputMode="tel" defaultValue={phone} /></Field>
          <Button type="submit" variant="royal">ابعت الكود</Button>
        </form>
      </Sheet>
    </div>
  );
}
