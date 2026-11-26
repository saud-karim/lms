import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { useSessionUser } from '@/domains/identity/AuthContext';
import { useTeacherDashboard } from '@/domains/reporting/api';
import { dateTime, egp, num, pct, relative } from '@/shared/format';
import { Badge, Card, ListItem, QueryView, Row, Screen, SectionTitle, Stat, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function TeacherDashboardScreen() {
  const user = useSessionUser();
  const q = useTeacherDashboard();
  const { c } = useTheme();
  return (
    <Screen title={`صباح الخير يا أستاذ ${user.name.split(' ')[0]}`} subtitle={user.tenant.name} onRefresh={q.refetch}>
      <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={{ position: 'absolute', top: 20, end: 16 }}>
        <Txt v="small" color={c.royalInk}>الإعدادات</Txt>
      </Pressable>
      <QueryView q={q}>
        {(d) => (
          <>
            <Row style={{ marginBottom: 10 }}>
              <Stat label="طلاب نشطين" value={num(d.activeStudents)} tone="royalInk" />
              <Stat label="نسبة الحضور" value={pct(d.attendanceRate)} tone="mintText" />
            </Row>
            <Row style={{ marginBottom: 12 }}>
              <Stat label="إيراد الشهر" value={egp(d.monthRevenuePiastres)} />
              <Stat label="واجبات متأخرة" value={num(d.lateHomework)} tone="coralText" />
            </Row>
            {d.nextLive ? (
              <Card tone="night" onPress={() => router.push('/t/live')}>
                <Txt v="small" color={c.saffron}>اللايف الجاي</Txt>
                <Txt v="title" color={c.onNight}>{d.nextLive.title}</Txt>
                <Txt v="muted" color={c.nightMuted}>{dateTime(d.nextLive.startsAt)} · {d.nextLive.invitedCount} طالب</Txt>
              </Card>
            ) : null}
            <SectionTitle>النهارده</SectionTitle>
            {d.today.length === 0 ? <Txt v="muted">مفيش مواعيد النهارده.</Txt> : d.today.map((t, i) => (
              <ListItem key={i} title={`${t.time} · ${t.title}`} subtitle={t.subtitle} right={t.done ? <Badge label="خلص" tone="mint" /> : undefined} />
            ))}
            <SectionTitle>محتاجين متابعة</SectionTitle>
            {d.atRisk.length === 0 ? <Txt v="muted">كله تمام 👌</Txt> : d.atRisk.map((s) => (
              <ListItem key={s.studentId} title={s.name} subtitle={[s.reason, s.centerName].filter(Boolean).join(' · ')} right={<Badge label="متابعة" tone="coral" />} onPress={() => router.push(`/student/${s.studentId}`)} />
            ))}
            <SectionTitle>آخر المدفوعات</SectionTitle>
            {d.recentPayments.map((p) => (
              <ListItem key={p.id} title={p.studentName} subtitle={`${p.courseTitle ?? ''} · ${relative(p.paidAt)}`} right={<Txt v="bold" color={c.mintText}>{egp(p.amountPiastres)}</Txt>} />
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
