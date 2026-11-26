import { Linking } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useStudent } from '@/domains/people/api';
import { date, egp, pct } from '@/shared/format';
import { Badge, Button, Card, ListItem, QueryView, Row, Screen, SectionTitle, Stat, Txt } from '@/shared/ui/kit';
import { STUDENT_STATUS as STATUS } from '@/domains/people/labels';

export default function StudentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useStudent(id);
  return (
    <>
      <Stack.Screen options={{ title: q.data?.name ?? 'الطالب' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q}>
          {(s) => (
            <>
              <Card>
                <Row style={{ justifyContent: 'space-between' }}><Txt v="title">{s.name}</Txt><Badge label={STATUS[s.status][0]} tone={STATUS[s.status][1]} /></Row>
                <Txt v="muted">{s.code} · {s.groupName ?? s.centerName ?? '—'}</Txt>
                <Row style={{ marginTop: 10 }}>
                  <Button label="اتصل بالطالب" kind="ghost" onPress={() => void Linking.openURL(`tel:${s.phone}`)} style={{ flex: 1 }} />
                  {s.parentPhone ? <Button label="اتصل بولي الأمر" kind="ghost" onPress={() => void Linking.openURL(`tel:${s.parentPhone}`)} style={{ flex: 1 }} /> : null}
                </Row>
              </Card>
              <Row style={{ marginBottom: 12 }}>
                <Stat label="متوسط الدرجات" value={s.avgScore === null ? '—' : pct(s.avgScore)} tone="royalInk" />
                <Stat label="الحضور" value={s.attendanceRate === null ? '—' : pct(s.attendanceRate)} tone="mintText" />
              </Row>
              <SectionTitle>الدرجات</SectionTitle>
              {s.scores.length === 0 ? <Txt v="muted">مفيش درجات.</Txt> : s.scores.map((x) => <ListItem key={x.label} title={x.label} right={<Txt v="bold">{x.score}/{x.max}</Txt>} />)}
              <SectionTitle>المدفوعات</SectionTitle>
              {s.payments.length === 0 ? <Txt v="muted">مفيش مدفوعات.</Txt> : s.payments.map((p) => <ListItem key={p.id} title={egp(p.amountPiastres)} subtitle={`${p.method} · ${date(p.paidAt)}`} />)}
            </>
          )}
        </QueryView>
      </Screen>
    </>
  );
}
