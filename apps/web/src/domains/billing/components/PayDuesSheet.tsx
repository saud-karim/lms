import { useState } from 'react';
import { CreditCard, Loader2, Lock, Smartphone, Store } from 'lucide-react';
import type { PaymentMethod } from '@hessa/contracts';
import { formatMoney } from '@/shared/lib/money';
import { Button, Sheet, confetti, useToast } from '@/shared/ui';
import { usePayDue } from '../api/billing';

export type DueItem = { id: string; label: string; amountPiastres: number; childName: string };
const OPTS: { m: PaymentMethod; l: string; d: string; icon: typeof Store; tone: string }[] = [
  { m: 'VODAFONE_CASH', l: 'فودافون كاش', d: 'هيوصلك طلب دفع على موبايلك', icon: Smartphone, tone: 'c-coral' },
  { m: 'FAWRY', l: 'فوري', d: 'رقم مرجعي تدفع بيه من أي فرع', icon: Store, tone: 'c-saffron' },
  { m: 'CARD', l: 'كارت', d: 'فيزا أو ميزة', icon: CreditCard, tone: 'c-royal' },
];

/** Parent pay flow: pick a method, confirm, each due is paid through POST /dues/:id/pay. */
export function PayDuesSheet({ dues, onClose }: { dues: DueItem[] | null; onClose: () => void }) {
  const pay = usePayDue();
  const toast = useToast();
  const [method, setMethod] = useState<PaymentMethod>('VODAFONE_CASH');
  const [busy, setBusy] = useState(false);
  const sum = (dues ?? []).reduce((a, d) => a + d.amountPiastres, 0);
  const go = async () => {
    if (!dues) return;
    setBusy(true);
    try {
      for (const d of dues) await pay.mutateAsync({ id: d.id, method });
      onClose(); confetti(); toast(`اتدفع ${formatMoney(sum)}، والإيصال هيوصلك واتساب`, { icon: Lock });
    } catch { toast('الدفع ما كملش، جرّب تاني', { warn: true }); }
    finally { setBusy(false); }
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowRight' ? -1 : 0;
    if (!d) return; e.preventDefault();
    const n = (i + d + OPTS.length) % OPTS.length; setMethod(OPTS[n]!.m);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <Sheet open={!!dues} onClose={onClose} title="ادفع المصاريف">
      <div className="list" style={{ marginBottom: 16 }}>
        {dues?.map((d) => <div key={d.id} className="row"><span className="grow"><span className="t1">{d.label}</span><span className="t2">{d.childName}</span></span><span className="num">{formatMoney(d.amountPiastres)}</span></div>)}
      </div>
      <div role="radiogroup" aria-label="طريقة الدفع">
        {OPTS.map((o, i) => (
          <button key={o.m} type="button" className="pay-opt" role="radio" aria-checked={method === o.m} tabIndex={method === o.m ? 0 : -1} onClick={() => setMethod(o.m)} onKeyDown={(e) => onKey(e, i)}>
            <span className="rd" /><span className={'ico-box ' + o.tone}><o.icon aria-hidden /></span>
            <span className="grow"><span className="t1">{o.l}</span><span className="t2">{o.d}</span></span>
          </button>
        ))}
      </div>
      <Button variant="royal" block style={{ marginTop: 16, minHeight: 52 }} disabled={busy} onClick={() => void go()}>
        {busy ? <><Loader2 className="spin" aria-hidden />بنأكد الدفع...</> : <><Lock aria-hidden />ادفع {formatMoney(sum)}</>}
      </Button>
    </Sheet>
  );
}
