import { View } from 'react-native';
import { router } from 'expo-router';
import { useSessionUser } from '@/domains/identity/AuthContext';
import { useStudentHome } from '@/domains/reporting/api';
import { dateTime, egp, date } from '@/shared/format';
import { Badge, Card, ListItem, Progress, QueryView, Row, Screen, SectionTitle, Stat, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function StudentHomeScreen() {
  const user = useSessionUser();
  const q = useStudentHome();
  const { c } = useTheme();
  return (
    <Screen title={`أهلًا يا ${user.name.split(' ')[0]} 👋`} subtitle={user.tenant.name} onRefresh={q.refetch}>
      <QueryView q={q}>
        {(h) => (
          <>
            {h.continueLesson ? (
              <Card tone="night" onPress={() => router.push(`/lesson/${h.continueLesson!.lessonId}`)}>
                <Txt v="small" color={c.saffron}>كمّل من مكان ما وقفت</Txt>
                <Txt v="title" color={c.onNight}>{h.continueLesson.title}</Txt>
                <Txt v="muted" color={c.nightMuted} style={{ marginBottom: 10 }}>{h.continueLesson.courseTitle}</Txt>
                <Progress value={h.continueLesson.progressPct} color={c.saffron} />
              </Card>
            ) : null}
            <Row style={{ marginBottom: 12 }}>
              <Stat label="ترتيبك" value={`${h.rank.position} من ${h.rank.of}`} tone="royalInk" />
              <Stat label="المحفظة" value={egp(h.walletBalancePiastres)} tone="mintText" />
            </Row>
            {h.nextExam ? (
              <Card onPress={() => router.push('/s/exams')} style={{ backgroundColor: c.saffronSoft, borderColor: c.saffronSoft }}>
                <Txt v="small">الامتحان الجاي</Txt>
                <Txt v="bold">{h.nextExam.title}</Txt>
                <Txt v="muted">{dateTime(h.nextExam.opensAt)} · {h.nextExam.durationMin} دقيقة</Txt>
              </Card>
            ) : null}
            <SectionTitle>كورساتك</SectionTitle>
            {h.courses.length === 0 ? <Txt v="muted">لسه مش مشترك في كورسات. شوف المتجر.</Txt> : h.courses.map((co) => (
              <Card key={co.id} onPress={() => router.push(`/course/${co.id}`)}>
                <Row gap={12}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: co.coverColor, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="title" color="#fff">{co.coverSymbol}</Txt>
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Txt v="bold" numberOfLines={1}>{co.title}</Txt>
                    <Progress value={co.progressPct} />
                  </View>
                </Row>
              </Card>
            ))}
            <SectionTitle>الواجبات</SectionTitle>
            {h.homework.length === 0 ? <Txt v="muted">مفيش واجبات دلوقتي 🎉</Txt> : h.homework.map((hw) => (
              <ListItem key={hw.id} title={hw.title} subtitle={`${hw.courseTitle} · آخر ميعاد ${date(hw.dueAt)}`}
                right={<Badge label={hw.done ? 'اتسلّم' : 'مستني'} tone={hw.done ? 'mint' : 'saffron'} />} onPress={() => router.push('/homework')} />
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
