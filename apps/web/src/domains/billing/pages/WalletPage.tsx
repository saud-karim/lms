import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Smartphone, Ticket, Wallet as WalletIcon } from 'lucide-react';
import { HttpError } from '@/app/api/client';
import { useSessionUser } from '@/app/auth/AuthContext';
import { formatMoney, poundsFromPiastres } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { Button, ELEMS, Field, Hero, SecH, Sheet, View, confetti, useToast } from '@/shared/ui';
import { useRedeemCode, useWallet } from '../api/billing';

export function WalletPage() {
  const user = useSessionUser();
  const q = useWallet();
  const [redeem, setRedeem] = useState(false);
  const toast = useToast();
  const w = q.data;
  const spent = w ? -w.transactions.filter((t) => t.amountPiastres < 0).reduce((a, t) => a + t.amountPiastres, 0) : 0;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {w && (
        <>
          <Hero tone="saffron" title="المحفظة" element={ELEMS.wallet} sub="اشحني مرة وادفعي أي كورس أو مذكرة بضغطة."
            figs={[{ value: Math.round(w.balancePiastres / 100), suffix: 'ج', label: 'رصيدك' }, { value: Math.round(spent / 100), suffix: 'ج', label: 'صرفتي الترم ده' }]}
            acts={<><Button variant="ink" icon={Ticket} onClick={() => setRedeem(true)}>اشحني بكود</Button><Button variant="line" icon={Smartphone} onClick={() => toast('هيوصلك طلب دفع على فودافون كاش', { icon: Smartphone })}>فودافون كاش</Button></>}
          />
          <div className="grid-2 stagger">
            <section>
              <SecH title="العمليات" />
              <div className="list">
                {w.transactions.map((t) => {
                  const inn = t.amountPiastres > 0;
                  return (
                    <div key={t.id} className="row">
                      <span className={'ico-box ' + (inn ? 'c-mint' : 'c-grey')}>{inn ? <ArrowDownLeft aria-hidden /> : <ArrowUpRight aria-hidden />}</span>
                      <span className="grow"><span className="t1">{t.label}</span><span className="t2">{fmtShort(t.at)}</span></span>
                      <span className="num" style={{ fontSize: 17, color: inn ? 'var(--mint-text)' : 'var(--text)' }}>{inn ? '+' : ''}{formatMoney(t.amountPiastres)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="wallet-card on-dark">
              <span className="deco-ring" aria-hidden />
              <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}><b>محفظة حصّة</b><WalletIcon aria-hidden /></div>
              <div style={{ position: 'relative' }}><span className="small" style={{ color: 'var(--night-muted)' }}>الرصيد المتاح</span><div className="bal num">{poundsFromPiastres(w.balancePiastres)} <small style={{ fontSize: 18 }}>ج</small></div></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', fontSize: 13, color: 'var(--night-muted)' }}><span>{user.name}</span><span className="ltr">{user.phone}</span></div>
            </section>
          </div>
        </>
      )}
      <RedeemSheet open={redeem} onClose={() => setRedeem(false)} onDone={(bal) => { confetti(); toast(`اتشحنت المحفظة، رصيدك ${formatMoney(bal)}`, { icon: WalletIcon }); }} />
    </View>
  );
}

export function RedeemSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (balance: number) => void }) {
  const redeem = useRedeemCode();
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code')).trim();
    if (code.length < 6) { setErr('الكود 12 حرف ورقم، زي HSA-7K2Q-91XD'); return; }
    try { const w = await redeem.mutateAsync(code); setErr(null); onClose(); onDone(w.balancePiastres); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نتحقق من الكود'); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="اشحني بكود">
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <p className="muted">اكتبي الكود اللي على الكارت من السنتر.</p>
        <Field id="rdC" label="الكود" error={err} hint="جرّبي HSA-7K2Q-91XD"><input id="rdC" name="code" dir="ltr" autoComplete="off" placeholder="HSA-XXXX-XXXX" aria-invalid={!!err} style={{ letterSpacing: '.06em' }} /></Field>
        <Button type="submit" variant="royal" icon={Ticket} disabled={redeem.isPending}>اشحني</Button>
      </form>
    </Sheet>
  );
}
