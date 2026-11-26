import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCourse } from '@/domains/learning/api';
import { duration } from '@/shared/format';
import { Badge, Card, ListItem, QueryView, Screen, SectionTitle, Txt } from '@/shared/ui/kit';

const TYPE: Record<string, string> = { VIDEO: 'فيديو', PDF: 'ملف PDF', EXAM: 'امتحان', LIVE_RECORDING: 'تسجيل لايف' };

export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useCourse(id);
  return (
    <>
      <Stack.Screen options={{ title: q.data?.title ?? 'الكورس' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q}>
          {(co) => (
            <>
              <Card tone="night">
                <Txt v="title" color="#EEF1FA">{co.title}</Txt>
                <Txt v="muted" color="#B4BBD3">{co.grade} · {co.lessonsCount} درس</Txt>
                {co.description ? <Txt v="body" color="#EEF1FA" style={{ marginTop: 6 }}>{co.description}</Txt> : null}
              </Card>
              {co.chapters.length === 0 ? <Txt v="muted">الأستاذ لسه منزّلش دروس.</Txt> : co.chapters.map((ch) => (
                <SectionBlock key={ch.id} title={ch.title}>
                  {ch.lessons.filter((l) => l.state === 'PUBLISHED').map((l) => (
                    <ListItem key={l.id} title={l.title} subtitle={[TYPE[l.type], duration(l.durationSec)].filter(Boolean).join(' · ')}
                      right={l.maxViews ? <Badge label={`${l.maxViews} مشاهدات`} tone="muted" /> : undefined}
                      onPress={l.type === 'VIDEO' || l.type === 'LIVE_RECORDING' ? () => router.push(`/lesson/${l.id}`) : undefined} />
                  ))}
                </SectionBlock>
              ))}
            </>
          )}
        </QueryView>
      </Screen>
    </>
  );
}

function SectionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return <><SectionTitle>{title}</SectionTitle>{children}</>;
}
