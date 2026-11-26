import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { AttemptResult } from '@hessa/contracts';
import { useStartAttempt, useSubmitAttempt } from '@/domains/learning/api';
import { errorMessage } from '@/shared/api/client';
import { Badge, Button, Card, ErrorState, Loading, Row, Screen, Txt } from '@/shared/ui/kit';
import { fonts, useTheme } from '@/shared/ui/theme';

export default function ExamAttempt() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const start = useStartAttempt();
  const submit = useSubmitAttempt();
  const { c } = useTheme();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<AttemptResult | null>(null);

  useEffect(() => { start.mutate(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const a = start.data;
  const left = a ? Math.max(0, Math.floor((new Date(a.endsAt).getTime() - now) / 1000)) : 0;

  async function doSubmit() {
    if (!a || submit.isPending || result) return;
    try {
      const r = await submit.mutateAsync({ attemptId: a.attemptId, answers: a.questions.map((q) => ({ questionId: q.id, choiceIndex: answers[q.id] ?? null })) });
      setResult(r);
    } catch (e) { Alert.alert('مقدرناش نسلّم', errorMessage(e)); }
  }
  useEffect(() => { if (a && left === 0 && !result) void doSubmit(); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = <Stack.Screen options={{ title: title ?? 'الامتحان', headerRight: () => (a && !result ? <Badge label={`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`} tone={left < 60 ? 'coral' : 'saffron'} /> : null) }} />;

  if (start.isPending || start.isIdle) return <>{header}<Screen><Loading /></Screen></>;
  if (start.isError) return <>{header}<Screen><ErrorState error={start.error} onRetry={() => start.mutate(id)} /></Screen></>;

  if (result) {
    return (
      <>
        {header}
        <Screen title="النتيجة">
          <Card tone="night" style={{ alignItems: 'center' }}>
            <Txt v="display" color={c.saffron} style={{ fontSize: 44, lineHeight: 60 }}>{result.score} / {result.max}</Txt>
            <Txt v="muted" color={c.nightMuted}>{result.score / result.max >= 0.85 ? 'برافو عليك! 🎉' : 'كويس، راجع الأخطاء تحت'}</Txt>
          </Card>
          {result.review.map((r, i) => (
            <Card key={r.questionId}>
              <Txt v="bold">{i + 1}. {r.text}</Txt>
              {r.choices.map((ch, ci) => (
                <Txt key={ci} v="body" color={ci === r.correct ? c.mintText : ci === r.chosen ? c.coralText : c.muted}>
                  {ci === r.correct ? '✓ ' : ci === r.chosen ? '✗ ' : '• '}{ch}
                </Txt>
              ))}
            </Card>
          ))}
          <Button label="رجوع" kind="ghost" onPress={() => router.back()} />
        </Screen>
      </>
    );
  }

  const answered = Object.keys(answers).length;
  return (
    <>
      {header}
      <Screen>
        {a!.questions.map((q, i) => (
          <Card key={q.id}>
            <Txt v="bold" style={{ marginBottom: 8 }}>{i + 1}. {q.text}</Txt>
            {q.choices.map((ch, ci) => {
              const on = answers[q.id] === ci;
              return (
                <Pressable key={ci} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setAnswers((s) => ({ ...s, [q.id]: ci }))}
                  style={{ borderWidth: 1.5, borderColor: on ? c.royal : c.line2, backgroundColor: on ? c.royalSoft : c.surface, borderRadius: 12, padding: 12, marginBottom: 8 }}>
                  <Row><View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: on ? c.royal : c.line2, backgroundColor: on ? c.royal : 'transparent' }} />
                    <Txt v="body" style={{ flex: 1, fontFamily: on ? fonts.bodyBold : fonts.body }}>{ch}</Txt></Row>
                </Pressable>
              );
            })}
          </Card>
        ))}
        <Button label={`سلّم (${answered}/${a!.questions.length})`} kind="accent" loading={submit.isPending}
          onPress={() => answered < a!.questions.length
            ? Alert.alert('فيه أسئلة مجاوبتهاش', 'متأكد إنك عايز تسلّم؟', [{ text: 'لأ', style: 'cancel' }, { text: 'سلّم', onPress: () => void doSubmit() }])
            : void doSubmit()} />
      </Screen>
    </>
  );
}
