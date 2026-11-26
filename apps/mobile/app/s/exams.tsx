import { router } from 'expo-router';
import type { ExamSummary } from '@hessa/contracts';
import { useExams } from '@/domains/learning/api';
import { dateTime } from '@/shared/format';
import { Badge, Button, Card, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';

const STATUS: Record<ExamSummary['status'], [string, 'mint' | 'saffron' | 'muted' | 'royal']> = {
  OPEN: ['مفتوح دلوقتي', 'mint'], SCHEDULED: ['قريب', 'saffron'], CLOSED: ['انتهى', 'muted'], DRAFT: ['مسودة', 'muted'],
};

export default function StudentExams() {
  const q = useExams();
  return (
    <Screen title="الامتحانات" onRefresh={q.refetch}>
      <QueryView q={q} isEmpty={(d) => d.length === 0} empty={{ title: 'مفيش امتحانات دلوقتي', hint: 'هنبعتلك إشعار أول ما الأستاذ ينزّل امتحان.' }}>
        {(exams) => exams.map((e) => {
          const [label, tone] = STATUS[e.status];
          return (
            <Card key={e.id}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                <Txt v="bold" style={{ flex: 1 }}>{e.title}</Txt>
                <Badge label={label} tone={tone} />
              </Row>
              <Txt v="muted">{e.courseTitle} · {e.questionsCount} سؤال · {e.durationMin} دقيقة</Txt>
              <Txt v="muted">{dateTime(e.opensAt)}</Txt>
              {e.status === 'OPEN' ? <Button label="ابدأ الامتحان" style={{ marginTop: 10 }} onPress={() => router.push(`/exam/${e.id}?title=${encodeURIComponent(e.title)}`)} /> : null}
            </Card>
          );
        })}
      </QueryView>
    </Screen>
  );
}
