import { useState } from 'react';
import { Check, MessageCircle, Phone, Wallet } from 'lucide-react';
import { formatMoney } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { scoreColor } from '@/shared/lib/tone';
import { Avatar, Button, Chip, Sheet, Tabs, confetti, useToast } from '@/shared/ui';
import { useRecordPayment } from '@/domains/billing/api/billing';
import { useStudent } from '../api/people';
import { StatusChip } from './StatusChip';

type Tab = 'grades' | 'att' | 'pay';

/** Student profile sheet: grades / attendance / payments, plus contact and record-payment actions. */
export function StudentSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useStudent(id);
  const [tab, setTab] = useState<Tab>('grades');
  const toast = useToast();
  const record = useRecordPayment();
  const s = q.data;

  const pay = async () => {
    if (!s) return;
    await record.mutateAsync({ studentId: s.id, amountPiastres: 45000, method: 'CASH' });
    confetti();
    toast(`اتسجّل دفع 450 ج من ${s.name}`, { icon: Wallet });
    void q.refetch();
  };

  return (
    <Sheet open={!!id} onClose={onClose} title="ملف الطالب" initialFocus='[role=tab][aria-selected="true"]'>
      {!s ? (
        <div aria-busy="true"><div className="sk" style={{ height: 64, marginBottom: 16 }} /><div className="sk" style={{ height: 180 }} /></div>
      ) : (
        <>
          <div className="st-head">
            <Avatar name={s.name} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 19 }}>{s.name}</div>
              <div className="small muted">{[s.centerName, s.groupName].filter(Boolean).join('، ')}</div>
            </div>
            <StatusChip status={s.status} />
          </div>
          <div className="kv">
            <div><span className="num">{s.avgScore ?? '–'}%</span><span className="l">متوسط الدرجات</span></div>
            <div><span className="num">{s.attendanceRate ?? '–'}%</span><span className="l">الحضور</span></div>
            <div><span className="num" style={s.missingHomework ? { color: 'var(--coral-text)' } : undefined}>{s.missingHomework}</span><span className="l">واجبات ناقصة</span></div>
          </div>
          <Tabs label="تفاصيل الطالب" value={tab} onChange={setTab} tabs={[{ value: 'grades', label: 'الدرجات' }, { value: 'att', label: 'الحضور' }, { value: 'pay', label: 'المدفوعات' }]} />
          <div className="tabpane enter" role="tabpanel" style={{ minHeight: 170 }} key={tab}>
            {tab === 'grades' && (
              <>
                <div className="gbars" role="img" aria-label={`درجات آخر ${s.scores.length} شهور`}>
                  {s.scores.map((x, i) => (
                    <div key={x.label} className="g"><b>{x.score}</b><i className="gy" style={{ height: `${(x.score / x.max) * 100}%`, background: scoreColor(x.score), ['--i' as string]: i }} /><span>{x.label.slice(0, 3)}</span></div>
                  ))}
                </div>
                {s.scores.at(-1) && <p className="small muted" style={{ marginTop: 10 }}>آخر درجة: {s.scores.at(-1)!.score} من {s.scores.at(-1)!.max}</p>}
              </>
            )}
            {tab === 'att' && (
              <>
                <div className="att-grid" role="img" aria-label={`حضر ${s.attendance.filter((a) => a.present).length} من آخر ${s.attendance.length} حصة`}>
                  {s.attendance.map((a) => <i key={a.date} className={a.present ? '' : 'x'} />)}
                </div>
                <div className="legend"><span><i style={{ background: 'var(--mint)' }} />حضر</span><span><i style={{ background: 'var(--coral)' }} />غاب</span></div>
              </>
            )}
            {tab === 'pay' && (
              <div className="list">
                {s.paymentStatus === 'LATE' && (
                  <div className="row"><span className="grow"><span className="t1">اشتراك الشهر ده</span><span className="t2">450 ج، متأخر</span></span>
                    <Button variant="mint" size="sm" icon={Wallet} onClick={() => void pay()} disabled={record.isPending}>سجّل الدفع</Button></div>
                )}
                {s.payments.map((p) => (
                  <div key={p.id} className="row"><span className="grow"><span className="t1">{p.method}</span><span className="t2">{formatMoney(p.amountPiastres)}، {fmtShort(p.paidAt)}</span></span><Chip tone="mint" icon={Check}>اتدفع</Chip></div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 18 }}>
            <Button variant="royal" icon={MessageCircle} onClick={() => toast(`الرسالة هتوصل ${s.parentName ?? 'ولي الأمر'} على واتساب`, { icon: MessageCircle })}>ابعت لولي الأمر</Button>
            <Button variant="ghost" icon={Phone} onClick={() => toast(`بنتصل بولي أمر ${s.name}${s.parentPhone ? ' على ' + s.parentPhone : ''}`, { icon: Phone })}>اتصل</Button>
          </div>
        </>
      )}
    </Sheet>
  );
}
