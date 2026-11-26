import { CreditCard, Smartphone, Store } from 'lucide-react';
import type { OnlineMethod } from '@hessa/contracts';

export const ONLINE_OPTS: { m: OnlineMethod; l: string; d: string; icon: typeof Store; tone: string }[] = [
  { m: 'CARD', l: 'كارت', d: 'فيزا أو ماستركارد أو ميزة', icon: CreditCard, tone: 'c-royal' },
  { m: 'VODAFONE_CASH', l: 'فودافون كاش', d: 'أو أي محفظة موبايل', icon: Smartphone, tone: 'c-coral' },
  { m: 'FAWRY', l: 'فوري', d: 'رقم مرجعي تدفع بيه من أي فرع', icon: Store, tone: 'c-saffron' },
];

/** Radio group of online methods, styled like the prototype's .pay-opt list (arrow keys move the choice). */
export function OnlineMethodPicker({ value, onChange }: { value: OnlineMethod; onChange: (m: OnlineMethod) => void }) {
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowRight' ? -1 : 0;
    if (!d) return; e.preventDefault();
    const n = (i + d + ONLINE_OPTS.length) % ONLINE_OPTS.length; onChange(ONLINE_OPTS[n]!.m);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="radiogroup" aria-label="طريقة الدفع">
      {ONLINE_OPTS.map((o, i) => (
        <button key={o.m} type="button" className="pay-opt" role="radio" aria-checked={value === o.m} tabIndex={value === o.m ? 0 : -1} onClick={() => onChange(o.m)} onKeyDown={(e) => onKey(e, i)}>
          <span className="rd" /><span className={'ico-box ' + o.tone}><o.icon aria-hidden /></span>
          <span className="grow"><span className="t1">{o.l}</span><span className="t2">{o.d}</span></span>
        </button>
      ))}
    </div>
  );
}
