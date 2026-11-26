import { Alert, Linking } from 'react-native';
import type { LiveSession } from '@hessa/contracts';
import { useLiveAction, useLiveSessions } from '@/domains/learning/api';
import { errorMessage } from '@/shared/api/client';
import { dateTime } from '@/shared/format';
import { Badge, Button, Card, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';

const STATUS: Record<LiveSession['status'], [string, 'coral' | 'saffron' | 'muted']> = {
  LIVE: ['شغال دلوقتي', 'coral'], SCHEDULED: ['متجدول', 'saffron'], ENDED: ['خلص', 'muted'], CANCELLED: ['اتلغى', 'muted'],
};

export default function LiveScreen() {
  const q = useLiveSessions();
  const act = useLiveAction();
  const run = (id: string, action: 'startLive' | 'endLive') => act.mutate({ id, action }, { onError: (e) => Alert.alert('مقدرناش', errorMessage(e)) });
  return (
    <Screen title="اللايف" subtitle="الجدولة من لوحة التحكم على الويب" onRefresh={q.refetch}>
      <QueryView q={q} isEmpty={(d) => d.length === 0} empty={{ title: 'مفيش لايفات متجدولة' }}>
        {(list) => list.map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: 'space-between' }}><Txt v="bold" style={{ flex: 1 }}>{l.title}</Txt><Badge label={STATUS[l.status][0]} tone={STATUS[l.status][1]} /></Row>
            <Txt v="muted">{dateTime(l.startsAt)} · {l.durationMin} دقيقة · {l.invitedCount} طالب</Txt>
            <Row style={{ marginTop: 10 }}>
              {l.status === 'SCHEDULED' ? <Button label="ابدأ" style={{ flex: 1 }} onPress={() => run(l.id, 'startLive')} disabled={act.isPending} /> : null}
              {l.status === 'LIVE' ? <Button label="افتح الميتنج" style={{ flex: 1 }} onPress={() => void Linking.openURL(l.meetUrl)} /> : null}
              {l.status === 'LIVE' ? <Button label="إنهاء" kind="danger" onPress={() => run(l.id, 'endLive')} disabled={act.isPending} /> : null}
            </Row>
          </Card>
        ))}
      </QueryView>
    </Screen>
  );
}
