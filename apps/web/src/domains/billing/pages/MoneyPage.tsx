import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BellRing, Check, FileText, Landmark, Mail, Plus, Receipt, Wallet } from 'lucide-react';
import { PaymentMethod as MethodEnum, type Payment, type PaymentMethod } from '@hessa/contracts';
import { formatMoney, formatNumber, parsePounds, poundsFromPiastres } from '@/shared/lib/money';
import { fmtDayTime, fmtShort } from '@/shared/lib/time';
import {
  Avatar, Button, Chip, CountUp, EmptyState, Field, FilterChips, HBars, Hero, ResponsiveTable, Ring, SecH, Seg, Sheet, StackBar, View, confetti, useMorph, useToast,
} from '@/shared/ui';
import { useStudents } from '@/domains/people/api/people';
import { METHOD_COLOR, METHOD_LABEL, useBillingSummary, usePayments, useRecordPayment } from '../api/billing';

const ST = { PAID: ['mint', 'اتدفع'], PENDING: ['saffron', 'مستني'], REFUNDED: ['grey', 'مرتجع'] } as const;
type StF = 'ALL' | Payment['status'];

export function MoneyPage() {
  const [sp, setSp] = useSearchParams();
  const status = (['PAID', 'PENDING', 'REFUNDED'].includes(sp.get('status') ?? '') ? sp.get('status') : 'ALL') as StF;
  const method = MethodEnum.safeParse(sp.get('method')).success ? (sp.get('method') as PaymentMethod) : undefined;
  const set = (k: string, v?: string) => { const n = new URLSearchParams(sp); if (v && v !== 'ALL') n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const sum = useBillingSummary();
  const all = usePayments({});
  const pays = usePayments({ status: status === 'ALL' ? undefined : status, method });
  const toast = useToast();
  const [recording, setRecording] = useState(false);
  const [payout, setPayout] = useState(false);
  const [tx, setTx] = useState<Payment | null>(null);
  const [reminded, remind] = useMorph();
  const s = sum.data;
  const pct = s ? Math.round((s.collectedPiastres / Math.max(1, s.collectedPiastres + s.pendingPiastres)) * 100) : 0;
  const n = (x: StF) => (all.data?.items ?? []).filter((p) => x === 'ALL' || p.status === x).length;
  const rows = pays.data?.items ?? [];

  return (
    <View loading={sum.isPending} error={sum.error} onRetry={() => void sum.refetch()}>
      {s && (
        <>
          <Hero tone="saffron" title="الفلوس" mini side={<Ring pct={pct} bottom="اتحصّل" />}
            sub={`إيراد الشهر لحد النهارده. ${formatMoney(s.pendingPiastres)} لسه مستنيين.`}
            figs={[
              { value: Math.round(s.monthRevenuePiastres / 100), suffix: 'ج', label: 'إيراد الشهر' },
              { value: Math.round(s.collectedPiastres / 100), suffix: 'ج', label: 'اتحصّل' },
              { value: Math.round(s.pendingPiastres / 100), suffix: 'ج', label: 'مستني' },
            ]}
            acts={<>
              <Button variant="ink" icon={Plus} onClick={() => setRecording(true)}>سجّل دفعة</Button>
              <Button variant="line" icon={BellRing} doneLabel={reminded} onClick={() => { remind('اتبعت التذكير'); toast(`اتبعت تذكير لأولياء أمور ${n('PENDING')} طالب على واتساب`, { icon: BellRing }); }}>فكّر المتأخرين</Button>
            </>}
          />
          <div className="grid-3 stagger" style={{ marginBottom: 28 }}>
            <section className="blk blk-night on-dark payout" style={{ padding: 24 }}>
              <span className="deco-ring" aria-hidden />
              <span className="small" style={{ color: 'var(--night-muted)', position: 'relative' }}>التسوية الجاية</span>
              <span className="num amt" style={{ position: 'relative' }}><CountUp value={Math.round(s.nextPayout.amountPiastres / 100)} /><small style={{ fontSize: 18 }}> ج</small></span>
              <span style={{ position: 'relative' }}>هيتحول لحسابك يوم {fmtShort(s.nextPayout.date)}</span>
              <div className="steps" aria-hidden><i className="on" /><i className="on" /><i /></div>
              <div className="bank"><Landmark aria-hidden /><span style={{ flex: 1 }}>حساب ينتهي بـ {s.nextPayout.bankLast4}</span></div>
              <Button variant="saffron" size="sm" icon={FileText} style={{ alignSelf: 'flex-start' }} onClick={() => setPayout(true)}>تفاصيل التسوية</Button>
            </section>
            <section className="panel"><SecH title="حسب السنتر" /><HBars items={s.byCenter.map((c) => ({ label: c.name, value: c.amountPiastres }))} format={poundsFromPiastres} /></section>
            <section className="panel"><SecH title="حسب طريقة الدفع" />
              <StackBar label="توزيع طرق الدفع" items={s.byMethod.map((m) => ({ label: METHOD_LABEL[m.method], value: Math.round(m.amountPiastres / 100), color: METHOD_COLOR[m.method] }))} />
            </section>
          </div>
          <section>
            <SecH title="العمليات" sub={`${formatNumber(pays.data?.total ?? 0)} عملية`} />
            <div className="toolbar">
              <FilterChips label="حالة الدفع" value={status} onChange={(v) => set('status', v)} options={[
                { value: 'ALL', label: 'الكل', count: n('ALL') }, { value: 'PAID', label: 'اتدفع', count: n('PAID') },
                { value: 'PENDING', label: 'مستني', count: n('PENDING') }, { value: 'REFUNDED', label: 'مرتجع', count: n('REFUNDED') },
              ]} />
              <div className="f" style={{ marginInlineStart: 'auto', minWidth: 180 }}>
                <label className="sr" htmlFor="txVia">طريقة الدفع</label>
                <select id="txVia" style={{ minHeight: 42, borderRadius: 999 }} value={method ?? 'ALL'} onChange={(e) => set('method', e.target.value)}>
                  <option value="ALL">كل الطرق</option>{MethodEnum.options.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
                </select>
              </div>
            </div>
            <div aria-busy={pays.isFetching || undefined}>
              <ResponsiveTable rows={rows} rowKey={(p) => p.id} onOpen={setTx}
                empty={<EmptyState title="مفيش عمليات بالفلتر ده">غيّر الحالة أو طريقة الدفع.</EmptyState>}
                columns={[
                  { head: 'الطالب', cell: (p, i) => <span className="nm"><Avatar name={p.studentName} i={i} /><span>{p.studentName}<small>{p.id}</small></span></span> },
                  { head: 'عن إيه', cell: (p) => <>{p.courseTitle ?? 'دفعة'}<div className="small muted">{p.centerName}</div></> },
                  { head: 'الطريقة', cell: (p) => (p.status === 'PENDING' ? <span className="small muted">لسه</span> : <span className="via"><i className="d" style={{ background: METHOD_COLOR[p.method] }} />{METHOD_LABEL[p.method]}</span>) },
                  { head: 'الوقت', className: 'small muted', cell: (p) => fmtDayTime(p.paidAt) },
                  { head: 'الحالة', cell: (p) => <Chip tone={ST[p.status][0]}>{ST[p.status][1]}</Chip> },
                  { head: 'المبلغ', className: 'r num', cell: (p) => <span style={{ fontSize: 16 }}>{formatMoney(p.amountPiastres)}</span> },
                ]}
                card={(p, i) => (
                  <button type="button" className="row row-btn" onClick={() => setTx(p)}>
                    <Avatar name={p.studentName} i={i} /><span className="grow"><span className="t1">{p.studentName}</span><span className="t2">{p.courseTitle ?? 'دفعة'}، {fmtShort(p.paidAt)}</span></span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}><span className="num" style={{ fontSize: 16 }}>{formatMoney(p.amountPiastres)}</span><Chip tone={ST[p.status][0]}>{ST[p.status][1]}</Chip></span>
                  </button>
                )}
              />
            </div>
          </section>
          <RecordPaymentSheet open={recording} onClose={() => setRecording(false)} />
          <Sheet open={payout} onClose={() => setPayout(false)} title="تفاصيل التسوية">
            <div className="receipt" style={{ margin: 0 }}>
              <div className="r"><span>اتحصّل الشهر ده</span><b className="num">{formatMoney(s.collectedPiastres)}</b></div>
              <div className="r"><span className="muted">خصومات (عمولة ورسوم دفع ومرتبات)</span><span className="num">{formatMoney(s.nextPayout.amountPiastres - s.collectedPiastres)}</span></div>
              <div className="r"><b>هيتحول يوم {fmtShort(s.nextPayout.date)}</b><b className="num" style={{ fontSize: 18 }}>{formatMoney(s.nextPayout.amountPiastres)}</b></div>
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>بيوصل الحساب اللي بينتهي بـ {s.nextPayout.bankLast4} خلال يوم عمل.</p>
            <Button variant="ghost" block icon={Mail} style={{ marginTop: 14 }} onClick={() => { setPayout(false); toast('كشف الحساب هيوصل على إيميلك خلال دقيقة', { icon: Mail }); }}>ابعت كشف الحساب على الإيميل</Button>
          </Sheet>
          <TxSheet tx={tx} onClose={() => setTx(null)} />
        </>
      )}
    </View>
  );
}

function TxSheet({ tx, onClose }: { tx: Payment | null; onClose: () => void }) {
  const record = useRecordPayment();
  const toast = useToast();
  return (
    <Sheet open={!!tx} onClose={onClose} title={tx ? `عملية ${tx.id}` : ''}>
      {tx && (
        <>
          <div className="receipt" style={{ margin: 0 }}>
            <div className="r"><span className="muted">الطالب</span><b>{tx.studentName}</b></div>
            <div className="r"><span className="muted">عن إيه</span><b>{tx.courseTitle ?? 'دفعة'}</b></div>
            <div className="r"><span className="muted">الطريقة</span><b>{tx.status === 'PENDING' ? 'لسه' : METHOD_LABEL[tx.method]}</b></div>
            <div className="r"><span className="muted">المبلغ</span><b className="num">{formatMoney(tx.amountPiastres)}</b></div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            {tx.status === 'PENDING'
              ? <Button variant="mint" icon={Wallet} style={{ flex: 1 }} disabled={record.isPending} onClick={async () => {
                  await record.mutateAsync({ studentId: tx.studentId, amountPiastres: tx.amountPiastres, method: 'CASH' });
                  onClose(); confetti(); toast(`اتسجّل دفع ${formatMoney(tx.amountPiastres)} من ${tx.studentName}`, { icon: Wallet });
                }}>اتدفع كاش</Button>
              : <Button variant="ghost" icon={Receipt} style={{ flex: 1 }} onClick={() => { onClose(); toast('الإيصال اتبعت واتساب', { icon: Receipt }); }}>ابعت الإيصال</Button>}
          </div>
        </>
      )}
    </Sheet>
  );
}

function RecordPaymentSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const late = useStudents({ search: '', centerId: '', status: 'LATE_PAYMENT' });
  const record = useRecordPayment();
  const toast = useToast();
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [err, setErr] = useState<string | null>(null);
  const students = late.data?.pages[0]?.items ?? [];
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = parsePounds(String(fd.get('amount')));
    if (!amount) { setErr('اكتب مبلغ صحيح'); return; }
    setErr(null);
    const p = await record.mutateAsync({ studentId: String(fd.get('student')), amountPiastres: amount, method });
    onClose(); confetti(); toast(`اتسجّل دفع ${formatMoney(p.amountPiastres)} من ${p.studentName}`, { icon: Check });
  };
  return (
    <Sheet open={open} onClose={onClose} title="سجّل دفعة">
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <Field id="rpS" label="الطالب"><select id="rpS" name="student">{students.map((s) => <option key={s.id} value={s.id}>{s.name} (متأخر)</option>)}</select></Field>
        <Field id="rpA" label="المبلغ (ج)" error={err}><input id="rpA" name="amount" inputMode="numeric" dir="ltr" defaultValue="450" aria-invalid={!!err} /></Field>
        <div className="f"><span className="lb" id="rpVL">الطريقة</span>
          <Seg label="الطريقة" value={method} onChange={setMethod} options={(['CASH', 'VODAFONE_CASH', 'FAWRY', 'CARD'] as const).map((m) => ({ value: m, label: METHOD_LABEL[m].replace(' في السنتر', '') }))} />
        </div>
        <Button type="submit" variant="ink" icon={Check} disabled={record.isPending || !students.length}>سجّل الدفعة</Button>
      </form>
    </Sheet>
  );
}
