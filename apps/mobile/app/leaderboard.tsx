import { Stack } from 'expo-router';
import { useLeaderboard } from '@/domains/reporting/api';
import { num } from '@/shared/format';
import { Card, QueryView, Row, Screen, SectionTitle, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

const MEDAL = ['🥇', '🥈', '🥉'];

export default function LeaderboardScreen() {
  const q = useLeaderboard();
  const { c } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'لوحة الشرف' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q}>
          {(b) => (
            <>
              <Card tone="night">
                <Txt v="small" color={c.nightMuted}>ترتيبك</Txt>
                <Txt v="display" color={c.saffron}>#{b.me.position} <Txt v="muted" color={c.nightMuted}>من {b.of}</Txt></Txt>
                <Txt v="bold" color={c.onNight}>{num(b.me.points)} نقطة</Txt>
              </Card>
              {b.rows.map((r) => (
                <Card key={r.studentId} style={r.me ? { borderColor: c.royal, borderWidth: 2 } : undefined}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row><Txt v="title" style={{ width: 40 }}>{MEDAL[r.position - 1] ?? r.position}</Txt><Txt v="bold">{r.name}{r.me ? ' (إنت)' : ''}</Txt></Row>
                    <Txt v="bold" color={c.royalInk}>{num(r.points)}</Txt>
                  </Row>
                </Card>
              ))}
              <SectionTitle>إزاي تجمع نقط؟</SectionTitle>
              {b.rules.map((r) => (
                <Row key={r.label} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                  <Txt v="body">{r.label}</Txt><Txt v="bold" color={c.mintText}>+{r.points}</Txt>
                </Row>
              ))}
            </>
          )}
        </QueryView>
      </Screen>
    </>
  );
}
