import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import type { OnlineMethod } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { formatMoney } from '@/shared/lib/money';
import { Button, Sheet, useToast } from '@/shared/ui';
import { goToCheckout, useStartDueCheckout } from '../api/billing';
import { OnlineMethodPicker } from './OnlineMethods';

export type DueItem = { id: string; label: string; amountPiastres: number; childName: string };

/**
 * Parent pay flow: pick a method, then "ادفع أونلاين" starts a checkout (POST /dues/:id/checkout) and
 * redirects to the provider (Paymob, or the dev sandbox). One checkout covers one due, so with several
 * dues the first one is paid and the rest stay listed for the next round.
 */
export function PayDuesSheet({ dues, onClose }: { dues: DueItem[] | null; onClose: () => void }) {
  const start = useStartDueCheckout();
  const toast = useToast();
  const [method, setMethod] = useState<OnlineMethod>('CARD');
  const first = dues?.[0];
  const go = async () => {
    if (!first) return;
    try {
      const { checkoutUrl } = await start.mutateAsync({ id: first.id, method });
      goToCheckout(checkoutUrl);
    } catch (x) { toast(x instanceof HttpError ? x.body.message : 'الدفع ما بدأش، جرّب تاني', { warn: true }); }
  };
  const busy = start.isPending || start.isSuccess;
  return (
    <Sheet open={!!dues} onClose={onClose} title="ادفع المصاريف">
      <div className="list" style={{ marginBottom: 16 }}>
        {dues?.map((d) => <div key={d.id} className="row"><span className="grow"><span className="t1">{d.label}</span><span className="t2">{d.childName}</span></span><span className="num">{formatMoney(d.amountPiastres)}</span></div>)}
      </div>
      <OnlineMethodPicker value={method} onChange={setMethod} />
      {dues && dues.length > 1 && <p className="small muted" style={{ marginTop: 12 }}>كل بند بيتدفع لوحده أونلاين. هنبدأ بـ«{first?.label}».</p>}
      <Button variant="royal" block style={{ marginTop: 16, minHeight: 52 }} disabled={busy || !first} onClick={() => void go()}>
        {busy ? <><Loader2 className="spin" aria-hidden />بنحوّلك لصفحة الدفع...</> : <><Lock aria-hidden />ادفع أونلاين {first ? formatMoney(first.amountPiastres) : ''}</>}
      </Button>
      <p className="small muted" style={{ marginTop: 10, textAlign: 'center' }}>الدفع بيتم على صفحة Paymob الآمنة، وبعدها بترجع هنا تلقائي.</p>
    </Sheet>
  );
}
