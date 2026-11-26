import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import type { OnlineMethod } from '@hessa/contracts';
import { METHOD_LABEL, ONLINE_METHODS, usePaymentIntent, useRedeemCode, useStartTopupCheckout, useWallet } from '@/domains/billing/api';
import { errorMessage } from '@/shared/api/client';
import { egp, relative } from '@/shared/format';
import { Badge, Button, Card, Field, ListItem, QueryView, Row, Screen, SectionTitle, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function WalletScreen() {
  const q = useWallet();
  const redeem = useRedeemCode();
  const topup = useStartTopupCheckout();
  const { c } = useTheme();
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState<OnlineMethod>('VODAFONE_CASH');
  const [intentId, setIntentId] = useState<string | null>(null);
  const intent = usePaymentIntent(intentId);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onRedeem() {
    setMsg(null);
    try { await redeem.mutateAsync(code.trim()); setCode(''); setMsg({ ok: true, text: 'تمام! الكود اتشحن في محفظتك' }); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); }
  }
  async function onTopup() {
    setMsg(null);
    const pounds = Number(amount);
    if (!Number.isFinite(pounds) || pounds < 10 || pounds > 10000) { setMsg({ ok: false, text: 'المبلغ من 10 لـ 10,000 ج' }); return; }
    try {
      const r = await topup.mutateAsync({ method, amountPiastres: Math.round(pounds * 100) });
      setIntentId(r.intentId);
      await Linking.openURL(r.checkoutUrl);
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); }
  }
  const paid = intent.data?.status === 'PAID';
  useEffect(() => {
    if (paid) { setIntentId(null); setMsg({ ok: true, text: 'الشحن تم بنجاح' }); void q.refetch(); }
  }, [paid]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title="المحفظة" onRefresh={q.refetch}>
      <QueryView q={q}>
        {(w) => (
          <>
            <Card tone="night">
              <Txt v="small" color={c.nightMuted}>رصيدك</Txt>
              <Txt v="display" color={c.onNight} style={{ fontSize: 34, lineHeight: 50 }}>{egp(w.balancePiastres)}</Txt>
            </Card>
            {msg ? <Txt v="bold" color={msg.ok ? c.mintText : c.coralText} style={{ marginBottom: 10 }}>{msg.text}</Txt> : null}
            <Card>
              <Txt v="title">اشحن بكود</Txt>
              <Field label="الكود" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="XXXX-XXXX" />
              <Button label="اشحن" kind="accent" onPress={onRedeem} loading={redeem.isPending} disabled={code.trim().length < 6} />
            </Card>
            <Card>
              <Txt v="title">اشحن أونلاين</Txt>
              <Field label="المبلغ (جنيه)" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
              <Row style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                {ONLINE_METHODS.map((m) => (
                  <Button key={m} label={METHOD_LABEL[m]} kind={m === method ? 'primary' : 'ghost'} onPress={() => setMethod(m)} style={{ minHeight: 40 }} />
                ))}
              </Row>
              <Button label="كمّل للدفع" onPress={onTopup} loading={topup.isPending} />
              {intentId ? <Txt v="muted" style={{ marginTop: 8 }}>مستنيين تأكيد الدفع… ارجع للأبلكيشن بعد ما تخلّص.</Txt> : null}
              {intent.data?.status === 'FAILED' ? <Txt v="bold" color={c.coralText}>الدفع مكملش، جرّب تاني</Txt> : null}
            </Card>
            <SectionTitle>آخر العمليات</SectionTitle>
            {w.transactions.length === 0 ? <Txt v="muted">مفيش عمليات لسه.</Txt> : w.transactions.map((t) => (
              <ListItem key={t.id} title={t.label} subtitle={relative(t.at)}
                right={<Badge label={(t.amountPiastres > 0 ? '+' : '') + egp(t.amountPiastres)} tone={t.amountPiastres > 0 ? 'mint' : 'coral'} />} />
            ))}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
