import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { BillingSummary, CodeBatch, Page, Payment, PurchaseResult, Store, Wallet, type PaymentMethod } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  VODAFONE_CASH: 'فودافون كاش', FAWRY: 'فوري', CARD: 'كارت', CASH: 'كاش في السنتر', WALLET: 'المحفظة', CODE: 'كود',
};
export const METHOD_COLOR: Record<PaymentMethod, string> = {
  VODAFONE_CASH: 'var(--coral)', FAWRY: 'var(--saffron)', CARD: 'var(--royal)', CASH: 'var(--mint)', WALLET: 'var(--night-2)', CODE: 'var(--line-2)',
};

export const useBillingSummary = () => useQuery({ queryKey: ['billing', 'summary'], queryFn: () => api('billingSummary', { schema: BillingSummary }) });
export const usePayments = (f: { status?: string; method?: PaymentMethod }) =>
  useQuery({
    queryKey: ['billing', 'payments', f],
    queryFn: () => api('listPayments', { query: { page: 1, pageSize: 50, status: f.status, method: f.method }, schema: Page(Payment) }),
    placeholderData: keepPreviousData,
  });

export function useRecordPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { studentId: string; courseId?: string; amountPiastres: number; method: PaymentMethod }) => api('recordPayment', { body: b, schema: Payment }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['billing'] }); qc.invalidateQueries({ queryKey: ['students'] }); qc.invalidateQueries({ queryKey: ['reports'] }); },
  });
}

export const useCodeBatches = () => useQuery({ queryKey: ['codes'], queryFn: () => api('listCodeBatches', { schema: z.array(CodeBatch) }) });
export function useCreateCodeBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { courseId: string; count: number; valuePiastres: number }) => api('createCodeBatch', { body: b, schema: CodeBatch }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['codes'] }),
  });
}

export const useWallet = () => useQuery({ queryKey: ['wallet'], queryFn: () => api('wallet', { schema: Wallet }) });
export function useRedeemCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api('redeemCode', { body: { code }, schema: Wallet }),
    onSuccess: (w) => { qc.setQueryData(['wallet'], w); qc.invalidateQueries({ queryKey: ['reports', 'student'] }); },
  });
}
export function usePayDue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, method }: { id: string; method: PaymentMethod }) => api('payDue', { params: { id }, body: { method }, schema: Payment }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports', 'parent'] }),
  });
}

export const useStore = () => useQuery({ queryKey: ['store'], queryFn: () => api('store', { schema: Store }) });
export function useBuyCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => api('buyCourse', { params: { courseId }, schema: PurchaseResult }),
    onSuccess: () => {
      for (const k of [['store'], ['wallet'], ['courses'], ['reports', 'student']]) qc.invalidateQueries({ queryKey: k });
    },
  });
}
