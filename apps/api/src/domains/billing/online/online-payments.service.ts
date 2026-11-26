import { Inject, Injectable, Logger } from '@nestjs/common';
import type { CheckoutStart, OnlineMethod, PaymentIntentStatus, StartTopupRequest } from '@hessa/contracts';
import type { PaymentIntent } from '@prisma/client';
import { Clock } from '../../../shared/clock';
import { Errors } from '../../../shared/errors/domain-error';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AttendanceService } from '../../attendance/attendance.service';
import { UsersService } from '../../identity/users/users.service';
import { TenancyService } from '../../tenancy/tenancy.service';
import { fakeSignedCallback } from './fake.gateway';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway';

export type WebhookOutcome = 'PAID' | 'FAILED' | 'DUPLICATE' | 'IGNORED';

/**
 * Online checkout through a PaymentGateway (Paymob, or the dev FakeGateway).
 * The webhook is the only thing that settles money; the tenant always comes from the PaymentIntent row.
 */
@Injectable()
export class OnlinePaymentsService {
  private readonly log = new Logger('OnlinePayments');

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly attendance: AttendanceService,
    private readonly clock: Clock,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  get provider(): PaymentGateway['provider'] { return this.gateway.provider; }

  /** Parent starts paying one of their child's dues online. */
  async startDueCheckout(tenantId: string, parentId: string, dueId: string, method: OnlineMethod): Promise<CheckoutStart> {
    const due = await this.prisma.due.findFirst({ where: { id: dueId, tenantId } });
    if (!due || !(await this.tenancy.isParentOf(tenantId, parentId, due.studentId))) throw Errors.notFound('المستحق');
    if (due.paidAt) throw Errors.conflict('DUE_ALREADY_PAID', 'تم دفع هذا المستحق بالفعل');
    return this.start(tenantId, parentId, { purpose: 'DUE', refId: due.id, studentId: due.studentId, amountPiastres: due.amountPiastres, method, description: due.label });
  }

  /** Student tops up their own wallet online. */
  async startTopupCheckout(tenantId: string, studentId: string, body: StartTopupRequest): Promise<CheckoutStart> {
    if (!(await this.tenancy.isStudent(tenantId, studentId))) throw Errors.notFound('الطالب');
    return this.start(tenantId, studentId, { purpose: 'WALLET_TOPUP', refId: studentId, studentId, amountPiastres: body.amountPiastres, method: body.method, description: 'شحن المحفظة' });
  }

  private async start(
    tenantId: string, payerId: string,
    i: { purpose: 'DUE' | 'WALLET_TOPUP'; refId: string; studentId: string; amountPiastres: number; method: OnlineMethod; description: string },
  ): Promise<CheckoutStart> {
    const intent = await this.prisma.paymentIntent.create({
      data: { tenantId, purpose: i.purpose, refId: i.refId, studentId: i.studentId, createdById: payerId, amountPiastres: i.amountPiastres, method: i.method, provider: this.gateway.provider, status: 'PENDING' },
    });
    const payer = (await this.users.profilesByIds([payerId])).get(payerId);
    try {
      const { providerRef, checkoutUrl } = await this.gateway.createCheckout({
        intentId: intent.id, amountPiastres: i.amountPiastres, method: i.method, description: i.description,
        customer: { name: payer?.name ?? 'NA', phone: payer?.phone ?? 'NA' },
      });
      await this.prisma.paymentIntent.update({ where: { id: intent.id }, data: { providerRef } });
      return { intentId: intent.id, checkoutUrl };
    } catch (e) {
      await this.prisma.paymentIntent.update({ where: { id: intent.id }, data: { status: 'FAILED' } });
      throw e;
    }
  }

  /** Polled by the web return page. Only the payer who started the intent can read it. */
  async status(tenantId: string, userId: string, intentId: string): Promise<PaymentIntentStatus> {
    const it = await this.prisma.paymentIntent.findFirst({ where: { id: intentId, tenantId, createdById: userId } });
    if (!it) throw Errors.notFound('عملية الدفع');
    return toStatus(it);
  }

  /**
   * Provider webhook (public). Verifies the HMAC, checks the amount against the intent, and settles once:
   * the PENDING/FAILED → PAID claim and the unique providerTxnId make duplicates no-ops.
   */
  async handleWebhook(body: unknown, hmac: string | undefined): Promise<{ outcome: WebhookOutcome }> {
    const tx = this.gateway.parseWebhook(body, hmac);
    if (!tx) throw Errors.unauthorized('INVALID_SIGNATURE', 'توقيع غير صالح');
    const intent = await this.prisma.paymentIntent.findUnique({ where: { id: tx.intentId } });
    if (!intent) throw Errors.notFound('عملية الدفع');
    if (tx.amountPiastres !== intent.amountPiastres) {
      this.log.warn(`amount mismatch on intent ${intent.id}`);
      throw Errors.invalid('AMOUNT_MISMATCH', 'المبلغ لا يطابق عملية الدفع');
    }
    const tenantId = intent.tenantId;
    if (intent.providerTxnId === tx.providerTxnId || intent.status === 'PAID') return { outcome: 'DUPLICATE' };
    if (tx.pending) return { outcome: 'IGNORED' };
    if (!tx.success) {
      await this.prisma.paymentIntent.updateMany({ where: { id: intent.id, tenantId, status: 'PENDING' }, data: { status: 'FAILED' } });
      return { outcome: 'FAILED' };
    }

    const now = this.clock.now();
    const placement = (await this.attendance.placements(tenantId)).get(intent.studentId);
    return this.prisma.$transaction(async (db) => {
      const claimed = await db.paymentIntent.updateMany({
        where: { id: intent.id, tenantId, status: { not: 'PAID' } },
        data: { status: 'PAID', providerTxnId: tx.providerTxnId, paidAt: now },
      });
      if (claimed.count === 0) return { outcome: 'DUPLICATE' as const };
      // Revenue rule: money landing in the wallet is not revenue yet; it becomes a Payment when
      // spent (store purchase), same as code top-ups. Only a settled due is revenue right away.
      const credit = (label: string) =>
        db.walletTransaction.create({ data: { tenantId, studentId: intent.studentId, label, amountPiastres: intent.amountPiastres, at: now } });
      if (intent.purpose === 'WALLET_TOPUP') {
        await credit('شحن أونلاين');
      } else {
        const open = await db.due.findFirst({ where: { id: intent.refId, tenantId, paidAt: null } });
        if (!open) {
          // Paid meanwhile by another route: keep the money on the child's wallet instead of losing it.
          await credit('رصيد من دفع مكرر لمستحق');
        } else {
          const payment = await db.payment.create({
            data: { tenantId, studentId: intent.studentId, courseId: null, centerId: placement?.centerId ?? null, amountPiastres: intent.amountPiastres, method: intent.method, status: 'PAID', paidAt: now },
          });
          await db.due.update({ where: { id: open.id }, data: { paidAt: now, paymentId: payment.id } });
          await db.paymentIntent.update({ where: { id: intent.id }, data: { paymentId: payment.id } });
        }
      }
      return { outcome: 'PAID' as const };
    });
  }

  /** Dev sandbox only (FakeGateway): returns a Paymob-shaped callback signed with the dev secret. */
  async sandboxCallback(intentId: string, success: boolean) {
    if (this.gateway.provider !== 'FAKE' || process.env.NODE_ENV === 'production') throw Errors.notFound('الصفحة');
    const it = await this.prisma.paymentIntent.findUnique({ where: { id: intentId } });
    if (!it || it.provider !== 'FAKE') throw Errors.notFound('عملية الدفع');
    return fakeSignedCallback(it, success, this.clock.now());
  }
}

function toStatus(it: PaymentIntent): PaymentIntentStatus {
  return {
    id: it.id, purpose: it.purpose, status: it.status, amountPiastres: it.amountPiastres,
    method: it.method as OnlineMethod, paidAt: it.paidAt ? it.paidAt.toISOString() : null,
  };
}
