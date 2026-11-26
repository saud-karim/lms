import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BillingSummary, CheckoutStart, PaymentIntentStatus, PurchaseResult, Store, Wallet, type OnlineMethod, type PaymentMethod } from '@hessa/contracts';
import { api } from '@/shared/api';

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  VODAFONE_CASH: 'فودافون كاش', FAWRY: 'فوري', CARD: 'كارت', CASH: 'كاش في السنتر', WALLET: 'المحفظة', CODE: 'كود',
};
export const ONLINE_METHODS: OnlineMethod[] = ['VODAFONE_CASH', 'FAWRY', 'CARD'];

export const useBillingSummary = () => useQuery({ queryKey: ['billing', 'summary'], queryFn: () => api('billingSummary', { schema: BillingSummary }) });

export const useWallet = () => useQuery({ queryKey: ['wallet'], queryFn: () => api('wallet', { schema: Wallet }) });
export function useRedeemCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api('redeemCode', { body: { code }, schema: Wallet }),
    onSuccess: (w) => { qc.setQueryData(['wallet'], w); qc.invalidateQueries({ queryKey: ['reports', 'student'] }); qc.invalidateQueries({ queryKey: ['store'] }); },
  });
}

export const useStore = () => useQuery({ queryKey: ['store'], queryFn: () => api('store', { schema: Store }) });
export function useBuyCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => api('buyCourse', { params: { courseId }, schema: PurchaseResult }),
    onSuccess: () => { for (const k of [['store'], ['wallet'], ['courses'], ['reports', 'student']]) qc.invalidateQueries({ queryKey: k }); },
  });
}

/* online payments: open the provider checkout in the browser, then poll the intent. */
export const useStartDueCheckout = () =>
  useMutation({ mutationFn: ({ id, method }: { id: string; method: OnlineMethod }) => api('startDueCheckout', { params: { id }, body: { method }, schema: CheckoutStart }) });
export const useStartTopupCheckout = () =>
  useMutation({ mutationFn: (b: { method: OnlineMethod; amountPiastres: number }) => api('startTopupCheckout', { body: b, schema: CheckoutStart }) });
export const usePaymentIntent = (id: string | null) =>
  useQuery({
    queryKey: ['payment-intent', id],
    enabled: !!id,
    queryFn: () => api('paymentIntentStatus', { params: { id: id! }, schema: PaymentIntentStatus }),
    refetchInterval: (q) => (q.state.data?.status === 'PENDING' ? 3000 : false),
  });
