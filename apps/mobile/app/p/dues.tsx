import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { OnlineMethod } from '@hessa/contracts';
import { METHOD_LABEL, ONLINE_METHODS, usePaymentIntent, useStartDueCheckout } from '@/domains/billing/api';
import { useParentWeekly } from '@/domains/reporting/api';
import { ChildPicker } from '@/domains/reporting/ChildPicker';
import { useSelectedChild } from '@/domains/reporting/useChild';
import { errorMessage } from '@/shared/api/client';
import { date, egp } from '@/shared/format';
import { Button, Card, Empty, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function Dues() {
  const { child } = useSelectedChild();
  const q = useParentWeekly(child?.id);
  const checkout = useStartDueCheckout();
  const qc = useQueryClient();
  const { c } = useTheme();
  const [method, setMethod] = useState<OnlineMethod>('VODAFONE_CASH');
  const [intentId, setIntentId] = useState<string | null>(null);
  const intent = usePaymentIntent(intentId);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const status = intent.data?.status;
  useEffect(() => {
    if (status === 'PAID') { setIntentId(null); setMsg({ ok: true, text: 'الدفع تم بنجاح، شكرًا!' }); void qc.invalidateQueries({ queryKey: ['reports', 'parent'] }); }
    if (status === 'FAILED') { setIntentId(null); setMsg({ ok: false, text: 'الدفع مكملش، جرّب تاني' }); }
  }, [status, qc]);

  async function pay(id: string) {
    setMsg(null);
    try {
      const r = await checkout.mutateAsync({ id, method });
      setIntentId(r.intentId);
      await Linking.openURL(r.checkoutUrl);
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); }
  }

  if (!child) return <Screen title="المصاريف"><Empty title="مفيش أولاد مربوطين بحسابك" /></Screen>;
  return (
    <Screen title="المصاريف" subtitle={child.name} onRefresh={q.refetch}>
      <ChildPicker />
      {msg ? <Txt v="bold" color={msg.ok ? c.mintText : c.coralText} style={{ marginBottom: 10 }}>{msg.text}</Txt> : null}
      {intentId ? <Txt v="muted" style={{ marginBottom: 10 }}>مستنيين تأكيد الدفع… ارجع للأبلكيشن بعد ما تخلّص.</Txt> : null}
      <QueryView q={q} isEmpty={(r) => r.dues.length === 0} empty={{ title: 'مفيش مصاريف مستحقة 👌' }}>
        {(r) => (
          <>
            <Txt v="small" style={{ marginBottom: 6 }}>طريقة الدفع</Txt>
            <Row style={{ marginBottom: 12, flexWrap: 'wrap' }}>
              {ONLINE_METHODS.map((m) => (
                <Button key={m} label={METHOD_LABEL[m]} kind={m === method ? 'primary' : 'ghost'} onPress={() => setMethod(m)} style={{ minHeight: 40 }} />
              ))}
            </Row>
            {r.dues.map((d) => (
              <Card key={d.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="bold" style={{ flex: 1 }}>{d.label}</Txt>
                  <Txt v="title" color={c.coralText}>{egp(d.amountPiastres)}</Txt>
                </Row>
                <Txt v="muted">مستحق {date(d.dueAt)}</Txt>
                <Button label={`ادفع بـ ${METHOD_LABEL[method]}`} kind="accent" style={{ marginTop: 10 }} onPress={() => pay(d.id)} loading={checkout.isPending && checkout.variables?.id === d.id} disabled={!!intentId} />
              </Card>
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
