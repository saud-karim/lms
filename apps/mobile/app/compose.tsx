import { useState } from 'react';
import { router, Stack } from 'expo-router';
import type { MessageRecipient } from '@hessa/contracts';
import { useRecipients, useStartConversation } from '@/domains/communication/api';
import { useSessionUser } from '@/domains/identity/AuthContext';
import { errorMessage } from '@/shared/api/client';
import { Button, Card, Field, ListItem, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function Compose() {
  const user = useSessionUser();
  const isTeacher = user.role === 'OWNER' || user.role === 'ASSISTANT';
  const { c } = useTheme();
  const [search, setSearch] = useState('');
  const [to, setTo] = useState<MessageRecipient | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const recipients = useRecipients(search.trim(), isTeacher && !to);
  const start = useStartConversation();

  async function send() {
    setErr(null);
    try {
      const t = await start.mutateAsync({ participantId: to?.id, subject: subject.trim(), body: body.trim() });
      router.replace(`/thread/${t.conversation.id}`);
    } catch (e) { setErr(errorMessage(e)); }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'رسالة جديدة' }} />
      <Screen>
        {isTeacher ? (
          to ? (
            <Card><Row style={{ justifyContent: 'space-between' }}><Txt v="bold">إلى: {to.name}</Txt><Button label="غيّر" kind="ghost" onPress={() => setTo(null)} style={{ minHeight: 36 }} /></Row></Card>
          ) : (
            <>
              <Field label="ابعت لمين؟" value={search} onChangeText={setSearch} placeholder="اسم الطالب أو ولي الأمر" />
              {(recipients.data ?? []).map((r) => (
                <ListItem key={r.id} title={r.name} subtitle={`${r.role === 'STUDENT' ? 'طالب' : 'ولي أمر'} · ${r.detail}`} onPress={() => setTo(r)} />
              ))}
            </>
          )
        ) : <Txt v="muted" style={{ marginBottom: 10 }}>الرسالة هتوصل للأستاذ مباشرة.</Txt>}
        <Field label="الموضوع" value={subject} onChangeText={setSubject} maxLength={120} />
        <Field label="الرسالة" value={body} onChangeText={setBody} multiline maxLength={2000} style={{ minHeight: 120, textAlignVertical: 'top', paddingTop: 12 }} />
        {err ? <Txt v="bold" color={c.coralText}>{err}</Txt> : null}
        <Button label="ابعت" onPress={send} loading={start.isPending} disabled={!body.trim() || (isTeacher && !to)} />
      </Screen>
    </>
  );
}
