import { useState } from 'react';
import { Stack } from 'expo-router';
import { useMyHomework, useSubmitHomework } from '@/domains/learning/api';
import { errorMessage } from '@/shared/api/client';
import { date } from '@/shared/format';
import { Badge, Button, Card, Field, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function HomeworkScreen() {
  const q = useMyHomework();
  const submit = useSubmitHomework();
  const { c } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function send(id: string) {
    setErr(null);
    try { await submit.mutateAsync({ id, body: body.trim() }); setOpen(null); setBody(''); } catch (e) { setErr(errorMessage(e)); }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'الواجبات' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q} isEmpty={(d) => d.length === 0} empty={{ title: 'مفيش واجبات دلوقتي 🎉' }}>
          {(list) => list.map((h) => (
            <Card key={h.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="bold" style={{ flex: 1 }}>{h.title}</Txt>
                <Badge label={h.done ? 'اتسلّم' : h.overdue ? 'متأخر' : 'مستني'} tone={h.done ? 'mint' : h.overdue ? 'coral' : 'saffron'} />
              </Row>
              <Txt v="muted">{h.courseTitle} · آخر ميعاد {date(h.dueAt)}</Txt>
              {h.description ? <Txt v="body" style={{ marginTop: 6 }}>{h.description}</Txt> : null}
              {!h.done && open !== h.id ? <Button label="سلّم الواجب" kind="ghost" style={{ marginTop: 10 }} onPress={() => { setOpen(h.id); setBody(''); setErr(null); }} /> : null}
              {open === h.id ? (
                <>
                  <Field label="إجابتك" value={body} onChangeText={setBody} multiline style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: 12 }} maxLength={5000} />
                  {err ? <Txt v="bold" color={c.coralText}>{err}</Txt> : null}
                  <Row>
                    <Button label="ابعت" onPress={() => send(h.id)} loading={submit.isPending} disabled={!body.trim()} style={{ flex: 1 }} />
                    <Button label="إلغاء" kind="ghost" onPress={() => setOpen(null)} />
                  </Row>
                </>
              ) : null}
            </Card>
          ))}
        </QueryView>
      </Screen>
    </>
  );
}
