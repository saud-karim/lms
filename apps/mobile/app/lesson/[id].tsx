import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useLesson, useLessonProgress } from '@/domains/learning/api';
import { errorMessage } from '@/shared/api/client';
import { duration } from '@/shared/format';
import { Badge, Button, Card, ListItem, Progress, QueryView, Row, Screen, SectionTitle, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

/** Fallback for demos when a lesson has no uploaded media yet. */
const SAMPLE_VIDEO = process.env.EXPO_PUBLIC_SAMPLE_VIDEO_URL || null;
const REPORT_EVERY_SEC = 15;

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useLesson(id);
  const progress = useLessonProgress(id);
  const { c } = useTheme();
  // Only VIDEO-type lessons play in the native player; mediaUrl comes from LessonPlayer.
  const source = q.data?.lesson.type === 'VIDEO' || q.data?.lesson.type === 'LIVE_RECORDING' ? (q.data.lesson.mediaUrl ?? SAMPLE_VIDEO) : null;
  const player = useVideoPlayer(source, (p) => { p.timeUpdateEventInterval = 1; });

  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const started = useRef(false);
  const lastReported = useRef(0);
  const total = q.data?.lesson.durationSec ?? 600;

  // Seed the position from the server's resume point.
  useEffect(() => { if (q.data && !started.current) { setPos(q.data.progress.positionSec); lastReported.current = q.data.progress.positionSec; } }, [q.data]);

  // Playback clock: the real player when a source exists, otherwise a simulated ticker (placeholder player).
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => {
      const next = source ? Math.floor(player.currentTime) : p + 1;
      return Math.min(next, total);
    }), 1000);
    return () => clearInterval(t);
  }, [playing, player, total, source]);

  function report(positionSec: number, completed = false) {
    const newView = !started.current;
    started.current = true;
    lastReported.current = positionSec;
    progress.mutate({ positionSec, completed, newView }, { onError: (e) => { setErr(errorMessage(e)); setPlaying(false); player.pause(); } });
  }

  useEffect(() => {
    if (!playing) return;
    if (pos >= total) { setPlaying(false); player.pause(); report(total, true); return; }
    if (pos - lastReported.current >= REPORT_EVERY_SEC) report(pos);
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle() {
    setErr(null);
    if (playing) { setPlaying(false); player.pause(); report(pos); return; }
    if (!started.current) report(pos);
    setPlaying(true);
    if (source) { player.currentTime = pos; player.play(); }
  }

  return (
    <>
      <Stack.Screen options={{ title: q.data?.lesson.title ?? 'الدرس' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q}>
          {(l) => {
            const pct = Math.round((pos / total) * 100);
            const outOfViews = l.progress.viewsLeft === 0 && !started.current;
            return (
              <>
                <View style={{ aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1f4b3a', borderWidth: 6, borderColor: '#7b5433', marginBottom: 12, justifyContent: 'center', alignItems: 'center' }}>
                  {source ? (
                    <VideoView player={player} style={{ width: '100%', height: '100%' }} nativeControls={false} contentFit="contain" />
                  ) : (
                    <>
                      <Txt v="small" color="#f6d365">{l.chapter.title}</Txt>
                      <Txt v="title" color="#f3f5ef" style={{ textAlign: 'center' }}>{l.lesson.title}</Txt>
                      <Txt v="muted" color="#dbe5dc">{playing ? 'بيشتغل…' : 'معاينة المشغّل'}</Txt>
                    </>
                  )}
                </View>
                <Progress value={pct} color={c.saffron} />
                <Row style={{ justifyContent: 'space-between', marginVertical: 8 }}>
                  <Txt v="muted">{duration(pos) || '0 دقيقة'} من {duration(total)}</Txt>
                  {l.progress.viewsLeft !== null ? <Badge label={`باقي ${l.progress.viewsLeft} مشاهدة`} tone={l.progress.viewsLeft > 0 ? 'saffron' : 'coral'} /> : null}
                </Row>
                {err ? <Txt v="bold" color={c.coralText}>{err}</Txt> : null}
                <Button label={playing ? 'إيقاف مؤقت' : l.progress.completed ? 'شوفه تاني' : pos > 0 ? 'كمّل' : 'شغّل الدرس'} onPress={toggle} disabled={outOfViews} />
                {outOfViews ? <Txt v="muted" style={{ marginTop: 8 }}>خلصت عدد المشاهدات المسموح بيه. كلّم الأستاذ.</Txt> : null}
                <Card style={{ marginTop: 12 }}>
                  <Txt v="muted">{l.course.title}</Txt>
                  <Txt v="bold">{l.chapter.title}</Txt>
                </Card>
                <SectionTitle>دروس الفصل</SectionTitle>
                {l.siblings.map((s) => (
                  <ListItem key={s.id} title={s.title} subtitle={duration(s.durationSec)}
                    right={s.id === l.lesson.id ? <Badge label="دلوقتي" /> : s.completed ? <Badge label="خلص" tone="mint" /> : undefined}
                    onPress={s.id === l.lesson.id ? undefined : () => router.replace(`/lesson/${s.id}`)} />
                ))}
              </>
            );
          }}
        </QueryView>
      </Screen>
    </>
  );
}
