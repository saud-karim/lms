import { useState } from 'react';
import { Building2, Eye, EyeOff, KeyRound, MapPin, Moon, Phone, User, Users } from 'lucide-react';
import { ChangePasswordRequest } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useSessionUser } from '@/app/auth/AuthContext';
import { useTheme } from '@/app/shell/theme';
import { formatNumber } from '@/shared/lib/money';
import { Button, Chip, ELEMS, Field, Hero, IconButton, SecH, View, useToast } from '@/shared/ui';
import { useCenters, useGroups } from '@/domains/people/api/people';
import { useChangePassword } from '../api/account';

/** Account settings for every role; teachers also see their centers and groups. */
export function SettingsPage() {
  const user = useSessionUser();
  const teacher = user.role === 'OWNER' || user.role === 'ASSISTANT';
  const { dark, toggle } = useTheme();
  return (
    <View>
      <Hero tone="night" title="الإعدادات" element={ELEMS.settings} sub={teacher ? 'حسابك والسناتر والمجموعات وشكل المنصة.' : 'حسابك وكلمة السر وشكل التطبيق.'}
        acts={<Button variant="saffron" icon={Moon} onClick={toggle}>{dark ? 'الوضع الفاتح' : 'الوضع الليلي'}</Button>} />
      <div className="grid-2 stagger">
        <section>
          <SecH title="حسابك" />
          <div className="list">
            <div className="row"><span className="ico-box c-royal"><User aria-hidden /></span><span className="grow"><span className="t1">{user.name}</span><span className="t2">{user.tenant.name}</span></span></div>
            <div className="row"><span className="ico-box c-grey"><Phone aria-hidden /></span><span className="grow"><span className="t1 ltr" style={{ textAlign: 'start' }}>{user.phone}</span><span className="t2">رقم الدخول</span></span></div>
          </div>
        </section>
        <PasswordForm />
      </div>
      {teacher && <TeacherPlaces />}
    </View>
  );
}

function PasswordInput({ id, name, label, error, autoComplete }: { id: string; name: string; label: string; error?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} error={error}>
      <div className="pw">
        <input id={id} name={name} type={show ? 'text' : 'password'} dir="ltr" autoComplete={autoComplete} aria-invalid={!!error} />
        <IconButton type="button" label={show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'} icon={show ? EyeOff : Eye} onClick={() => setShow((s) => !s)} />
      </div>
    </Field>
  );
}

function PasswordForm() {
  const change = useChangePassword();
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const confirm = String(f.get('confirm') ?? '');
    const parsed = ChangePasswordRequest.safeParse({ oldPassword: f.get('oldPassword'), newPassword: f.get('newPassword') });
    const next: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) next[String(i.path[0])] ??= i.path[0] === 'newPassword' && i.code === 'too_small' ? 'كلمة السر 6 حروف على الأقل' : i.message;
    if (parsed.success && parsed.data.newPassword !== confirm) next.confirm = 'التأكيد مش زي كلمة السر الجديدة';
    setErrs(next);
    if (!parsed.success || Object.keys(next).length) return;
    try { await change.mutateAsync(parsed.data); form.reset(); toast('كلمة السر اتغيّرت', { icon: KeyRound }); }
    catch (x) {
      if (x instanceof HttpError && x.body.code === 'WRONG_PASSWORD') setErrs({ oldPassword: x.body.message });
      else setErrs({ confirm: x instanceof HttpError ? x.body.message : 'مقدرناش نغيّر كلمة السر' });
    }
  };
  return (
    <section>
      <SecH title="تغيير كلمة السر" />
      <form className="form panel" onSubmit={(e) => void submit(e)} noValidate aria-label="تغيير كلمة السر">
        <PasswordInput id="pwOld" name="oldPassword" label="كلمة السر الحالية" error={errs.oldPassword} autoComplete="current-password" />
        <PasswordInput id="pwNew" name="newPassword" label="كلمة السر الجديدة" error={errs.newPassword} autoComplete="new-password" />
        <PasswordInput id="pwConf" name="confirm" label="أكّد كلمة السر الجديدة" error={errs.confirm} autoComplete="new-password" />
        <Button type="submit" variant="royal" icon={KeyRound} disabled={change.isPending}>غيّر كلمة السر</Button>
      </form>
    </section>
  );
}

function TeacherPlaces() {
  const centers = useCenters();
  const groups = useGroups();
  return (
    <div className="grid-2 stagger" style={{ marginTop: 24 }}>
      <section>
        <SecH title="السناتر" sub={centers.data ? `${centers.data.length} سناتر` : undefined} />
        <div className="list">
          {centers.data?.map((c) => (
            <div key={c.id} className="row"><span className="ico-box c-royal"><Building2 aria-hidden /></span><span className="grow"><span className="t1">{c.name}</span><span className="t2">{c.address}</span></span><Chip tone="grey" icon={Users}>{formatNumber(c.studentsCount)}</Chip></div>
          ))}
        </div>
      </section>
      <section>
        <SecH title="المجموعات" sub={groups.data ? `${groups.data.length} مجموعات` : undefined} />
        <div className="list">
          {groups.data?.map((g) => (
            <div key={g.id} className="row"><span className="ico-box c-mint"><MapPin aria-hidden /></span><span className="grow"><span className="t1">{g.name}</span><span className="t2">{centers.data?.find((c) => c.id === g.centerId)?.name}، {g.schedule}</span></span><Chip tone="grey" icon={Users}>{g.studentsCount}</Chip></div>
          ))}
        </div>
      </section>
    </div>
  );
}
