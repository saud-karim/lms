import { useState } from 'react';
import { CheckCircle2, FlaskConical, Loader2, XCircle } from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { OnlineMethod } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { areaOf, homeOf, useAuth } from '@/app/auth/AuthContext';
import { formatMoney } from '@/shared/lib/money';
import { Button, EmptyState, PageSkeleton, confetti } from '@/shared/ui';
import { completeSandbox, METHOD_LABEL, usePaymentIntent } from '../api/billing';

/** Provider redirect target (/pay/return?intent=…): hands off to the signed-in area's result page. */
export function PayReturnRedirect() {
  const { status, user } = useAuth();
  const [sp] = useSearchParams();
  if (status === 'loading') return <div id="app" dir="rtl" lang="ar"><main id="main"><div className="wrap"><PageSkeleton /></div></main></div>;
  if (!user) return <Navigate to="/login" replace />;
  const intent = sp.get('intent') ?? sp.get('merchant_order_id') ?? '';
  return <Navigate to={`/${areaOf(user.role)}/payment-result?intent=${encodeURIComponent(intent)}`} replace />;
}

/** Polls GET /payments/online/:id until the webhook settles the intent, then shows success / failure. */
export function PaymentResultPage() {
  const [sp] = useSearchParams();
  const id = sp.get('intent');
  const q = usePaymentIntent(id);
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [celebrated, setCelebrated] = useState(false);
  const it = q.data;
  const isTopup = it?.purpose === 'WALLET_TOPUP';
  const back = () => {
    for (const k of [['wallet'], ['reports'], ['billing']]) void qc.invalidateQueries({ queryKey: k });
    nav(isTopup ? '/s/wallet' : user ? (areaOf(user.role) === 'p' ? '/p/payments' : homeOf(user)) : '/');
  };
  if (it?.status === 'PAID' && !celebrated) { setCelebrated(true); confetti(); }

  if (!id) return <EmptyState panel icon={XCircle} title="مفيش عملية دفع">الرابط ناقص رقم العملية.</EmptyState>;
  if (q.error) return <EmptyState panel icon={XCircle} title="مش لاقيين العملية" actions={<Button variant="royal" onClick={back}>رجوع</Button>}>{q.error instanceof HttpError ? q.error.body.message : 'جرّب تاني'}</EmptyState>;
  if (!it || it.status === 'PENDING') {
    return (
      <EmptyState panel icon={Loader2} title="بنأكد الدفع...">
        <span role="status" aria-live="polite">لحظة واحدة، مستنيين تأكيد بوابة الدفع. متقفلش الصفحة.</span>
      </EmptyState>
    );
  }
  if (it.status === 'PAID') {
    return (
      <EmptyState panel icon={CheckCircle2} title={`اتدفع ${formatMoney(it.amountPiastres)}`} actions={<Button variant="royal" onClick={back}>{isTopup ? 'للمحفظة' : 'للمدفوعات'}</Button>}>
        <span role="status">{isTopup ? 'اتشحنت المحفظة' : 'اتسجل الدفع'} عن طريق {METHOD_LABEL[it.method]}، والإيصال هيوصلك واتساب.</span>
      </EmptyState>
    );
  }
  return (
    <EmptyState panel icon={XCircle} title="الدفع ما كملش" actions={<Button variant="royal" onClick={back}>جرّب تاني</Button>}>
      <span role="alert">مفيش أي مبلغ اتخصم. تقدر تحاول تاني أو تختار طريقة دفع تانية.</span>
    </EmptyState>
  );
}

/**
 * Dev-only stand-in for Paymob's checkout ("دفع تجريبي"), used when the API runs the FakeGateway.
 * It asks the API for a signed Paymob-shaped callback and posts it to the real webhook path.
 */
export function PaySandboxPage() {
  const [sp] = useSearchParams();
  const intent = sp.get('intent') ?? '';
  const amount = Number(sp.get('amount') ?? 0);
  const method = (sp.get('method') ?? 'CARD') as OnlineMethod;
  const [busy, setBusy] = useState<null | 'ok' | 'fail'>(null);
  const [err, setErr] = useState<string | null>(null);
  const finish = async (success: boolean) => {
    setBusy(success ? 'ok' : 'fail'); setErr(null);
    try { await completeSandbox(intent, success); window.location.assign(`/pay/return?intent=${encodeURIComponent(intent)}`); }
    catch (x) { setBusy(null); setErr(x instanceof HttpError ? x.body.message : 'حصلت مشكلة'); }
  };
  return (
    <div id="app" dir="rtl" lang="ar">
      <main id="main">
        <div className="wrap" style={{ maxWidth: 480, margin: '0 auto', paddingTop: 48 }}>
          <section className="panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <span className="ico-box c-saffron"><FlaskConical aria-hidden /></span>
              <span className="grow"><h1 style={{ fontSize: 22 }}>دفع تجريبي</h1><span className="small muted">بيئة تطوير: مفيش فلوس حقيقية بتتحرك</span></span>
            </div>
            <div className="list" style={{ marginBottom: 20 }}>
              <div className="row"><span className="grow"><span className="t1">المبلغ</span></span><span className="num">{formatMoney(amount)}</span></div>
              <div className="row"><span className="grow"><span className="t1">الطريقة</span></span><span>{METHOD_LABEL[method] ?? method}</span></div>
              <div className="row"><span className="grow"><span className="t1">رقم العملية</span></span><span className="ltr small">{intent}</span></div>
            </div>
            {err && <p role="alert" style={{ color: 'var(--coral-text, var(--coral))', marginBottom: 12 }}>{err}</p>}
            <div style={{ display: 'flex', gap: 10 }}>
              <Button variant="mint" icon={CheckCircle2} block disabled={!!busy || !intent} onClick={() => void finish(true)}>{busy === 'ok' ? 'بنأكد...' : 'نجاح'}</Button>
              <Button variant="coral" icon={XCircle} block disabled={!!busy || !intent} onClick={() => void finish(false)}>{busy === 'fail' ? 'بنلغي...' : 'فشل'}</Button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
