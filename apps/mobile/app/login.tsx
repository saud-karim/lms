import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { LoginRequest, fieldErrors, type DemoLoginRequest } from '@hessa/contracts';
import { useAuth } from '@/domains/identity/AuthContext';
import { errorMessage, HttpError } from '@/shared/api/client';
import { SHOW_DEMO } from '@/shared/config';
import { Button, Card, Field, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function Login() {
  const { login, demo } = useAuth();
  const { c } = useTheme();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const go = () => router.replace('/');

  async function submit() {
    setFormError(null);
    const parsed = LoginRequest.safeParse({ phone: phone.trim(), password });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error.flatten())); return; }
    setErrors({});
    setBusy('login');
    try { await login(parsed.data); go(); } catch (e) {
      if (e instanceof HttpError && e.body.details) setErrors(fieldErrors(e.body.details));
      setFormError(errorMessage(e));
    } finally { setBusy(null); }
  }

  async function asDemo(role: DemoLoginRequest['role']) {
    setFormError(null);
    setBusy(role);
    try { await demo(role); go(); } catch (e) { setFormError(errorMessage(e)); } finally { setBusy(null); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ marginTop: 40, marginBottom: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <Txt v="display" color={c.onSaffron}>ح</Txt>
          </View>
          <Txt v="display" style={{ fontSize: 34, lineHeight: 48 }}>أهلًا بيك في حصّة</Txt>
          <Txt v="muted">ادخل برقم موبايلك وكلمة السر اللي الأستاذ إداهالك.</Txt>
        </View>
        <Field label="رقم الموبايل" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="01xxxxxxxxx" maxLength={11} error={errors.phone} />
        <Field label="كلمة السر" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" error={errors.password} onSubmitEditing={submit} />
        {formError ? <Txt v="bold" color={c.coralText} style={{ marginBottom: 10 }}>{formError}</Txt> : null}
        <Button label="دخول" onPress={submit} loading={busy === 'login'} disabled={!!busy} />
        {SHOW_DEMO ? (
          <Card style={{ marginTop: 28 }}>
            <Txt v="small" style={{ marginBottom: 10 }}>تجربة سريعة (وضع التطوير بس)</Txt>
            <Row>
              {([['student', 'طالب'], ['parent', 'ولي أمر'], ['teacher', 'مدرّس']] as const).map(([r, l]) => (
                <Button key={r} label={l} kind="ghost" style={{ flex: 1 }} loading={busy === r} disabled={!!busy} onPress={() => asDemo(r)} />
              ))}
            </Row>
          </Card>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
