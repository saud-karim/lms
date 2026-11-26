import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarClock, Check, MessageCircle, Receipt, Wallet } from 'lucide-react';
import { useSessionUser } from '@/app/auth/AuthContext';
import { useGo } from '@/app/shell/useGo';
import { formatMoney, poundsFromPiastres } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { scoreColor } from '@/shared/lib/tone';
import { Avatar, Button, Chip, EmptyState, Hero, SecH, View } from '@/shared/ui';
import { PayDuesSheet, type DueItem } from '@/domains/billing/components/PayDuesSheet';
import { useParentWeekly } from '../api/reports';

export function KidSwitch({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  const user = useSessionUser();
  return (
    <div className="kid-sw" role="group" aria-label="اختار الابن">
      {user.children.map((k, i) => (
        <button key={k.id} type="button" className="kid" aria-pressed={k.id === value} onClick={() => onPick(k.id)}>
          <Avatar name={k.name} i={i} /><span className="tx">{k.name}<small>{k.grade}</small></span>
        </button>
      ))}
    </div>
  );
}

export function ParentWeeklyPage() {
  const user = useSessionUser();
  const { childId = user.children[0]?.id ?? '' } = useParams();
  const q = useParentWeekly(childId);
  const go = useGo();
  const [paying, setPaying] = useState<DueItem[] | null>(null);
  const r = q.data;
  if (!user.children.some((k) => k.id === childId)) {
    return <div className="wrap"><EmptyState panel title="الابن ده مش مربوط بحسابك" actions={<Button variant="royal" onClick={() => go(`/p/report/${user.children[0]?.id ?? ''}`)}>رجوع للتقرير</Button>} /></div>;
  }
  const first = r?.child.name.split(' ')[0] ?? '';
  const dueSum = r?.dues.reduce((a, d) => a + d.amountPiastres, 0) ?? 0;
  const attPct = r ? Math.round((r.attendance.attended / Math.max(1, r.attendance.total)) * 100) : 0;
  const avg = r ? Math.round(r.scores.reduce((a, s) => a + (s.score / s.max) * 100, 0) / Math.max(1, r.scores.length)) : 0;
  const trendUp = r ? (r.scores.at(-1)?.score ?? 0) >= (r.scores[0]?.score ?? 0) : true;
  const dueItems = (r?.dues ?? []).map((d) => ({ id: d.id, label: d.label, amountPiastres: d.amountPiastres, childName: r!.child.name }));

  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()} key={childId}>
      <KidSwitch value={childId} onPick={(id) => go(`/p/report/${id}`)} />
      {r && (
        <>
          <Hero tone="royal" title={`تقرير ${first} الأسبوعي`} mini={false}
            sub={`${r.child.grade}. ملخص الأسبوع ده من المستر.`}
            side={
              <div className="kidsum">
                <div className="hd"><Avatar name={r.child.name} /><span><b>{r.child.name}</b><span>{r.child.grade}</span></span></div>
                <div className="wk" role="img" aria-label={`حضر ${r.attendance.attended} من ${r.attendance.total} حصص`}>
                  {Array.from({ length: r.attendance.total }, (_, i) => <span key={i} className={i < r.attendance.attended ? 'ok' : 'x'}><i aria-hidden>{i < r.attendance.attended ? <Check /> : '×'}</i>حصة {i + 1}</span>)}
                </div>
              </div>
            }
            figs={[{ value: attPct, suffix: '%', label: 'الحضور' }, { value: avg, suffix: '%', label: 'متوسط الدرجات' }, { raw: `${r.homework.done}/${r.homework.total}`, label: 'واجبات اتسلّمت' }]}
            acts={<>
              <Button variant="saffron" icon={MessageCircle} onClick={() => go('/p/messages')}>كلّم المستر</Button>
              {dueSum > 0 && <Button variant="line" icon={Receipt} onClick={() => setPaying(dueItems)}>ادفع {formatMoney(dueSum)}</Button>}
            </>}
          />
          <div className="grid-2 stagger">
            <div className="stack">
              <section className="panel">
                <SecH title="الدرجات آخر 6 امتحانات" action={<Chip tone={trendUp ? 'mint' : 'coral'}>{trendUp ? 'بيتحسن' : 'بيقل'}</Chip>} />
                <div className="gbars" role="img" aria-label={`الدرجات من ${r.scores[0]?.score} لـ ${r.scores.at(-1)?.score}`}>
                  {r.scores.map((s, i) => <div key={s.label} className="g"><b>{s.score}</b><i className="gy" style={{ height: `${Math.max(8, Math.round((s.score - 50) * 2))}%`, ['--i' as string]: i, background: scoreColor(s.score) }} /><span>{s.label.slice(0, 3)}</span></div>)}
                </div>
              </section>
              <section className="panel">
                <SecH title="الحضور والواجبات" />
                <div className="kpi-row">
                  <div className="kpi"><span className="num">{r.attendance.attended}/{r.attendance.total}</span><span className="l">حصص حضرها</span></div>
                  <div className="kpi"><span className="num">{r.homework.done}/{r.homework.total}</span><span className="l">واجبات</span></div>
                </div>
              </section>
            </div>
            <div className="stack">
              {r.teacherNote && (
                <section className="panel">
                  <SecH title="كلمة من المستر" />
                  <p className="quote">{r.teacherNote}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}><span className="avatar av-sm av-n" aria-hidden>أس</span><span className="small"><b>أ/ أحمد سامي</b></span></div>
                </section>
              )}
              <section className="panel" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <span className="ico-box c-royal"><CalendarClock aria-hidden /></span><span style={{ flex: 1 }}><span className="small muted" style={{ display: 'block' }}>التقرير الجاي</span><b>الجمعة الجاية</b></span>
              </section>
              {r.dues.length ? (
                <section className="blk blk-saffron on-light">
                  <p className="rev-lbl">مصاريف مستحقة على {first}</p>
                  <p className="rev-num num" style={{ fontSize: 44 }}>{poundsFromPiastres(dueSum)}<small>ج</small></p>
                  <div style={{ margin: '10px 0 16px' }}>{r.dues.map((d) => <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '4px 0' }}><span>{d.label}، {fmtShort(d.dueAt)}</span><b className="num">{formatMoney(d.amountPiastres)}</b></div>)}</div>
                  <Button variant="ink" icon={Wallet} onClick={() => setPaying(dueItems)}>ادفع دلوقتي</Button>
                </section>
              ) : (
                <section className="panel" style={{ display: 'flex', gap: 14, alignItems: 'center' }}><span className="ico-box c-mint"><Check aria-hidden /></span><b>مفيش مصاريف مستحقة على {first}</b></section>
              )}
            </div>
          </div>
        </>
      )}
      <PayDuesSheet dues={paying} onClose={() => setPaying(null)} />
    </View>
  );
}
