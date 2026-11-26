import { useState } from 'react';
import { BookOpen, Check, ShoppingBag, Ticket, Wallet } from 'lucide-react';
import type { StoreCourse } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { formatMoney } from '@/shared/lib/money';
import { toneFromColor } from '@/shared/lib/tone';
import { Button, CourseCover, ELEMS, EmptyState, Hero, SecH, Sheet, View, confetti, useToast } from '@/shared/ui';
import { useBuyCourse, useStore } from '../api/billing';
import { RedeemSheet } from './WalletPage';

const BILLING_LABEL = { MONTHLY: 'في الشهر', ONE_TIME: 'مرة واحدة' } as const;

export function StorePage() {
  const q = useStore();
  const [pick, setPick] = useState<StoreCourse | null>(null);
  const [redeem, setRedeem] = useState(false);
  const toast = useToast();
  const s = q.data;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {s && (
        <>
          <Hero tone="royal" title="كورسات جديدة" element={ELEMS.wallet} sub="اشتركي في أي كورس من رصيد المحفظة على طول."
            figs={[{ value: Math.round(s.balancePiastres / 100), suffix: 'ج', label: 'رصيدك' }, { value: s.courses.length, label: 'كورس متاح' }]}
            acts={<Button variant="saffron" icon={Ticket} onClick={() => setRedeem(true)}>اشحني بكود</Button>} />
          <SecH title="متاح للاشتراك" />
          {s.courses.length ? (
            <div className="cgrid stagger">
              {s.courses.map((c) => (
                <button key={c.id} type="button" className="ccard lift" onClick={() => setPick(c)} aria-label={`${c.title}، ${formatMoney(c.pricePiastres)}`}>
                  <CourseCover tone={toneFromColor(c.coverColor)} symbol={c.coverSymbol} />
                  <span className="cbody">
                    <span className="ct">{c.title}</span>
                    <span className="cmeta">{c.lessonsCount} دروس، {c.grade}</span>
                    <span className="cmeta" style={{ fontWeight: 800, color: 'var(--text)' }}>{c.pricePiastres ? formatMoney(c.pricePiastres) : 'مجاني'} <span className="small muted">{c.pricePiastres ? BILLING_LABEL[c.billing] : ''}</span></span>
                  </span>
                </button>
              ))}
            </div>
          ) : <EmptyState panel icon={BookOpen} title="مشتركة في كل الكورسات">أول ما المستر ينزّل كورس جديد هيظهر هنا.</EmptyState>}
          <BuySheet course={pick} balance={s.balancePiastres} onClose={() => setPick(null)} onTopUp={() => { setPick(null); setRedeem(true); }} />
        </>
      )}
      <RedeemSheet open={redeem} onClose={() => setRedeem(false)} onDone={(b) => toast(`اتشحنت المحفظة، رصيدك ${formatMoney(b)}`, { icon: Wallet })} />
    </View>
  );
}

function BuySheet({ course, balance, onClose, onTopUp }: { course: StoreCourse | null; balance: number; onClose: () => void; onTopUp: () => void }) {
  const buy = useBuyCourse();
  const go = useGo();
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);
  const enough = !!course && balance >= course.pricePiastres;
  const confirm = async () => {
    if (!course) return;
    try {
      const r = await buy.mutateAsync(course.id);
      setErr(null); onClose(); confetti();
      toast(r.alreadyOwned ? 'إنتي مشتركة في الكورس ده بالفعل' : `اشتركتي، رصيدك دلوقتي ${formatMoney(r.balancePiastres)}`, { icon: Check });
      go(`/s/courses/${course.id}`);
    } catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نكمّل الاشتراك'); }
  };
  return (
    <Sheet open={!!course} onClose={() => { setErr(null); onClose(); }} title={course?.title ?? 'اشتراك'}>
      {course && (
        <div className="form">
          {course.description && <p className="muted">{course.description}</p>}
          <div className="list">
            <div className="row"><span className="grow">سعر الكورس</span><b className="num">{formatMoney(course.pricePiastres)}</b></div>
            <div className="row"><span className="grow">رصيدك</span><b className="num">{formatMoney(balance)}</b></div>
            <div className="row"><span className="grow">الرصيد بعد الاشتراك</span><b className="num" style={{ color: enough ? 'var(--mint-text)' : 'var(--coral)' }}>{formatMoney(balance - course.pricePiastres)}</b></div>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          {enough
            ? <Button variant="royal" icon={ShoppingBag} disabled={buy.isPending} onClick={() => void confirm()}>اشتركي بـ {formatMoney(course.pricePiastres)}</Button>
            : <><p className="small" style={{ color: 'var(--coral)' }} role="status">رصيدك مش كفاية، ناقصك {formatMoney(course.pricePiastres - balance)}.</p><Button variant="saffron" icon={Ticket} onClick={onTopUp}>اشحني المحفظة</Button></>}
        </div>
      )}
    </Sheet>
  );
}
