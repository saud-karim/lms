import { useState, type FormEvent } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { ChangePasswordRequest } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { homeOf, useAuth } from '@/app/auth/AuthContext';
import { useGo } from '@/app/shell/useGo';
import { Button, Field, useToast } from '@/shared/ui';
import { useChangePassword } from '../api/account';

/**
 * First login of an onboarded account (initial password = phone number): the user must pick
 * their own password before reaching the app. The router sends every area route here until done.
 */
export function ForceChangePasswordPage() {
  const { user, passwordChanged, logout } = useAuth();
  const change = useChangePassword();
  const go = useGo();
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = ChangePasswordRequest.safeParse({ oldPassword: f.get('oldPassword'), newPassword: f.get('newPassword') });
    const next: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) next[String(i.path[0])] ??= i.message;
    if (parsed.success && parsed.data.newPassword !== String(f.get('confirm') ?? '')) next.confirm = 'التأكيد مش زي كلمة السر الجديدة';
    setErrs(next);
    if (!parsed.success || Object.keys(next).length || !user) return;
    try {
      await change.mutateAsync(parsed.data);
      passwordChanged();
      toast('تمام، كلمة السر الجديدة اتحفظت', { icon: KeyRound });
      go(homeOf(user));
    } catch (x) {
      if (x instanceof HttpError && x.body.code === 'WRONG_PASSWORD') setErrs({ oldPassword: x.body.message });
      else setErrs({ confirm: x instanceof HttpError ? x.body.message : 'مقدرناش نغيّر كلمة السر' });
    }
  };

  return (
    <div id="app" dir="rtl" lang="ar">
      <main id="main">
        <div className="wrap" style={{ maxWidth: 480, margin: '0 auto', paddingTop: 48 }}>
          <h1 style={{ fontSize: 26, marginBottom: 8 }}>اختار كلمة سر جديدة</h1>
          <p className="muted" style={{ marginBottom: 20 }}>
            دي أول مرة تدخل يا {user?.name}. كلمة السر الحالية هي رقم موبايلك، ولازم تغيّرها قبل ما تكمّل.
          </p>
          <form className="form panel" onSubmit={(e) => void submit(e)} noValidate aria-label="تغيير كلمة السر الإجباري">
            <Field id="fcOld" label="كلمة السر الحالية (رقم موبايلك)" error={errs.oldPassword}>
              <input id="fcOld" name="oldPassword" type="password" dir="ltr" autoComplete="current-password" aria-invalid={!!errs.oldPassword} />
            </Field>
            <Field id="fcNew" label="كلمة السر الجديدة" error={errs.newPassword}>
              <input id="fcNew" name="newPassword" type="password" dir="ltr" autoComplete="new-password" aria-invalid={!!errs.newPassword} />
            </Field>
            <Field id="fcConf" label="أكّد كلمة السر الجديدة" error={errs.confirm}>
              <input id="fcConf" name="confirm" type="password" dir="ltr" autoComplete="new-password" aria-invalid={!!errs.confirm} />
            </Field>
            <Button type="submit" variant="royal" icon={KeyRound} disabled={change.isPending}>احفظ وكمّل</Button>
          </form>
          <div style={{ marginTop: 16 }}>
            <Button variant="ghost" icon={LogOut} onClick={() => void logout().then(() => go('/login'))}>خروج</Button>
          </div>
        </div>
      </main>
    </div>
  );
}
