import { View } from 'react-native';
import { METHOD_LABEL, useBillingSummary } from '@/domains/billing/api';
import { date, egp } from '@/shared/format';
import { Card, ListItem, QueryView, Row, Screen, SectionTitle, Stat, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function MoneyScreen() {
  const q = useBillingSummary();
  const { c } = useTheme();
  return (
    <Screen title="الفلوس" onRefresh={q.refetch}>
      <QueryView q={q}>
        {(s) => {
          const max = Math.max(1, ...s.monthly.map((m) => m.amountPiastres));
          const delta = s.lastMonthRevenuePiastres ? ((s.monthRevenuePiastres - s.lastMonthRevenuePiastres) / s.lastMonthRevenuePiastres) * 100 : 0;
          return (
            <>
              <Card tone="night">
                <Txt v="small" color={c.nightMuted}>إيراد الشهر</Txt>
                <Txt v="display" color={c.onNight}>{egp(s.monthRevenuePiastres)}</Txt>
                <Txt v="bold" color={delta >= 0 ? c.mint : c.coral}>{delta >= 0 ? '▲' : '▼'} {Math.abs(Math.round(delta))}% عن الشهر اللي فات</Txt>
              </Card>
              <Row style={{ marginBottom: 12 }}>
                <Stat label="اتحصّل" value={egp(s.collectedPiastres)} tone="mintText" />
                <Stat label="مستني" value={egp(s.pendingPiastres)} tone="coralText" />
              </Row>
              <SectionTitle>آخر الشهور</SectionTitle>
              <Card>
                <Row style={{ alignItems: 'flex-end', height: 120 }} gap={6}>
                  {s.monthly.map((m) => (
                    <View key={m.month} style={{ flex: 1, alignItems: 'center' }}>
                      <View style={{ width: '70%', height: Math.max(4, (m.amountPiastres / max) * 96), backgroundColor: c.royal, borderRadius: 6 }} accessibilityLabel={`${m.month}: ${egp(m.amountPiastres)}`} />
                      <Txt v="muted" style={{ fontSize: 10 }}>{m.month}</Txt>
                    </View>
                  ))}
                </Row>
              </Card>
              <SectionTitle>حسب طريقة الدفع</SectionTitle>
              {s.byMethod.map((m) => <ListItem key={m.method} title={METHOD_LABEL[m.method]} right={<Txt v="bold">{egp(m.amountPiastres)}</Txt>} />)}
              <SectionTitle>حسب السنتر</SectionTitle>
              {s.byCenter.map((m) => <ListItem key={m.name} title={m.name} right={<Txt v="bold">{egp(m.amountPiastres)}</Txt>} />)}
              <Card style={{ backgroundColor: c.saffronSoft, borderColor: c.saffronSoft }}>
                <Txt v="small">التحويل الجاي</Txt>
                <Txt v="bold">{egp(s.nextPayout.amountPiastres)} · {date(s.nextPayout.date)} · حساب ****{s.nextPayout.bankLast4}</Txt>
              </Card>
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}
