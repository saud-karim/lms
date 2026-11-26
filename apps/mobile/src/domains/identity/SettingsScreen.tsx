import { useState } from 'react';
import { router } from 'expo-router';
import { ChangePasswordRequest, fieldErrors } from '@hessa/contracts';
import { client } from '@/shared/api';
import { errorMessage, HttpError } from '@/shared/api/client';
import { API_BASE } from '@/shared/config';
import { Button, Card, Field, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';
import { useAuth, useSessionUser } from './AuthContext';

export function SettingsScreen({ forced = false }: { forced?: boolean }) {
  const user = useSessionUser();
  const { logout, markPasswordChanged } = useAuth();
  const { c } = useTheme();
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setMsg(null);
    const p = ChangePasswordRequest.safeParse({ oldPassword, newPassword });
    if (!p.success) { setErrors(fieldErrors(p.error.flatten())); return; }
    setErrors({});
    setBusy(true);
    try {
      await client.changePassword(p.data);
      setOld(''); setNew('');
      markPasswordChanged();
      setMsg({ ok: true, text: 'كلمة السر اتغيرت، والأجهزة التانية اتقفلت' });
      if (forced) router.replace('/');
    } catch (e) {
      if (e instanceof HttpError && e.body.details) setErrors(fieldErrors(e.body.details));
      setMsg({ ok: false, text: errorMessage(e) });
    } finally { setBusy(false); }
  }

  return (
    <Screen title="الإعدادات">
      {forced ? (
        <Card style={{ backgroundColor: c.saffronSoft, borderColor: c.saffronSoft }}>
          <Txt v="bold">لازم تغيّر كلمة السر الأول</Txt>
          <Txt v="muted">كلمة السر المبدئية هي رقم موبايلك، غيّرها عشان حسابك يبقى في أمان.</Txt>
        </Card>
      ) : null}
      <Card>
        <Txt v="title">{user.name}</Txt>
        <Txt v="muted">{user.phone} · {user.tenant.name}</Txt>
      </Card>
      <Card>
        <Txt v="title" style={{ marginBottom: 8 }}>تغيير كلمة السر</Txt>
        <Field label="كلمة السر الحالية" value={oldPassword} onChangeText={setOld} secureTextEntry error={errors.oldPassword} />
        <Field label="كلمة السر الجديدة" value={newPassword} onChangeText={setNew} secureTextEntry error={errors.newPassword} />
        {msg ? <Txt v="bold" color={msg.ok ? c.mintText : c.coralText} style={{ marginBottom: 8 }}>{msg.text}</Txt> : null}
        <Button label="حفظ" onPress={save} loading={busy} />
      </Card>
      <Button label="تسجيل خروج" kind="danger" onPress={() => void logout().then(() => router.replace('/login'))} />
      {__DEV__ ? <Txt v="muted" style={{ marginTop: 16 }}>API: {API_BASE}</Txt> : null}
    </Screen>
  );
}
