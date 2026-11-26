import { useParentWeekly } from '@/domains/reporting/api';
import { ChildPicker } from '@/domains/reporting/ChildPicker';
import { useSelectedChild } from '@/domains/reporting/useChild';
import { pct } from '@/shared/format';
import { Card, Empty, Progress, QueryView, Row, Screen, SectionTitle, Stat, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function ParentReport() {
  const { child } = useSelectedChild();
  const q = useParentWeekly(child?.id);
  const { c } = useTheme();
  if (!child) return <Screen title="تقرير الأسبوع"><Empty title="مفيش أولاد مربوطين بحسابك" hint="كلّم الأستاذ يربط حسابك بابنك." /></Screen>;
  return (
    <Screen title="تقرير الأسبوع" subtitle={`${child.name} · ${child.grade}`} onRefresh={q.refetch}>
      <ChildPicker />
      <QueryView q={q}>
        {(r) => (
          <>
            <Row style={{ marginBottom: 12 }}>
              <Stat label="الحضور" value={`${r.attendance.attended}/${r.attendance.total}`} tone="mintText" />
              <Stat label="الواجبات" value={`${r.homework.done}/${r.homework.total}`} tone="royalInk" />
            </Row>
            <SectionTitle>الدرجات</SectionTitle>
            {r.scores.length === 0 ? <Txt v="muted">مفيش امتحانات الأسبوع ده.</Txt> : r.scores.map((s) => (
              <Card key={s.label}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <Txt v="bold">{s.label}</Txt><Txt v="bold" color={c.royalInk}>{s.score}/{s.max} · {pct((s.score / s.max) * 100)}</Txt>
                </Row>
                <Progress value={(s.score / s.max) * 100} color={s.score / s.max >= 0.65 ? c.mint : c.coral} />
              </Card>
            ))}
            {r.teacherNote ? (
              <Card style={{ backgroundColor: c.saffronSoft, borderColor: c.saffronSoft }}>
                <Txt v="small">ملاحظة الأستاذ</Txt>
                <Txt v="body">{r.teacherNote}</Txt>
              </Card>
            ) : null}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
