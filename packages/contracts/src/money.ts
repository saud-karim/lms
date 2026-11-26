import { z } from 'zod';
import { Id, IsoDate, PageQuery, Piastres } from './common';

export const PaymentMethod = z.enum(['VODAFONE_CASH', 'FAWRY', 'CARD', 'CASH', 'WALLET', 'CODE']);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const Payment = z.object({
  id: Id, studentId: Id, studentName: z.string(), courseTitle: z.string().nullable(), centerName: z.string().nullable(),
  amountPiastres: Piastres, method: PaymentMethod, status: z.enum(['PAID', 'PENDING', 'REFUNDED']), paidAt: IsoDate,
});
export type Payment = z.infer<typeof Payment>;
export const PaymentsQuery = PageQuery.extend({ method: PaymentMethod.optional(), status: z.string().optional() });
export const RecordPaymentRequest = z.object({
  studentId: Id, courseId: Id.optional(), amountPiastres: Piastres.positive(), method: PaymentMethod,
});

export const BillingSummary = z.object({
  monthRevenuePiastres: Piastres, collectedPiastres: Piastres, pendingPiastres: Piastres,
  lastMonthRevenuePiastres: Piastres,
  byCenter: z.array(z.object({ name: z.string(), amountPiastres: Piastres })),
  byMethod: z.array(z.object({ method: PaymentMethod, amountPiastres: Piastres })),
  monthly: z.array(z.object({ month: z.string(), amountPiastres: Piastres })),
  nextPayout: z.object({ amountPiastres: Piastres, date: IsoDate, bankLast4: z.string() }),
});
export type BillingSummary = z.infer<typeof BillingSummary>;

export const CodeBatch = z.object({
  id: Id, courseTitle: z.string(), valuePiastres: Piastres, count: z.number().int(), used: z.number().int(), createdAt: IsoDate,
});
export const CreateCodeBatchRequest = z.object({ courseId: Id, count: z.number().int().min(1).max(1000), valuePiastres: Piastres.positive() });

export const Wallet = z.object({
  balancePiastres: Piastres,
  transactions: z.array(z.object({ id: Id, label: z.string(), amountPiastres: Piastres, at: IsoDate })),
});
export const RedeemCodeRequest = z.object({ code: z.string().min(6) });
