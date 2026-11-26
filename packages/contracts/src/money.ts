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

/** Parents settle a due from the child's wallet only; online methods go through POST /dues/:id/checkout. */
export const PayDueRequest = z.object({ method: z.literal('WALLET') });
export type PayDueRequest = z.infer<typeof PayDueRequest>;

/** student store: published courses the student is not enrolled in. */
export const StoreCourse = z.object({
  id: Id, title: z.string(), grade: z.string(), description: z.string(), coverSymbol: z.string(), coverColor: z.string(),
  pricePiastres: Piastres, billing: z.enum(['MONTHLY', 'ONE_TIME']), lessonsCount: z.number().int(),
});
export type StoreCourse = z.infer<typeof StoreCourse>;
export const Store = z.object({ balancePiastres: Piastres, courses: z.array(StoreCourse) });
export type Store = z.infer<typeof Store>;
export const PurchaseResult = z.object({
  courseId: Id, alreadyOwned: z.boolean(), chargedPiastres: Piastres, balancePiastres: Piastres,
});
export type PurchaseResult = z.infer<typeof PurchaseResult>;

// â”€â”€ online payments (Paymob; FakeGateway in dev) â”€â”€
export const OnlineMethod = z.enum(['CARD', 'VODAFONE_CASH', 'FAWRY']);
export type OnlineMethod = z.infer<typeof OnlineMethod>;
export const StartDueCheckoutRequest = z.object({ method: OnlineMethod });
export type StartDueCheckoutRequest = z.infer<typeof StartDueCheckoutRequest>;
/** Online wallet top-up: 10 â€“ 10,000 Ø¬. */
export const StartTopupRequest = z.object({ method: OnlineMethod, amountPiastres: Piastres.min(1_000).max(1_000_000) });
export type StartTopupRequest = z.infer<typeof StartTopupRequest>;
export const CheckoutStart = z.object({ intentId: Id, checkoutUrl: z.string().url() });
export type CheckoutStart = z.infer<typeof CheckoutStart>;
export const PaymentIntentStatus = z.object({
  id: Id, purpose: z.enum(['DUE', 'WALLET_TOPUP']), status: z.enum(['PENDING', 'PAID', 'FAILED']),
  amountPiastres: Piastres, method: OnlineMethod, paidAt: IsoDate.nullable(),
});
export type PaymentIntentStatus = z.infer<typeof PaymentIntentStatus>;
/** Dev sandbox only: a correctly signed Paymob-shaped callback the sandbox page posts to the webhook. */
export const SandboxCompleteRequest = z.object({ success: z.boolean() });
export const SandboxCallback = z.object({ hmac: z.string(), payload: z.record(z.unknown()) });
