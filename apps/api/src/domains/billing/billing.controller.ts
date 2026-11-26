import { Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  BillingSummary, CreateCodeBatchRequest, PayDueRequest, Payment, PaymentsQuery, PurchaseResult, RecordPaymentRequest, RedeemCodeRequest, Store,
} from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { UserThrottlerGuard } from '../../shared/auth/user-throttler.guard';
import { ZBody, ZQuery } from '../../shared/validation/zod';
import { BillingService } from './billing.service';

/** 10 code attempts per student per minute. */
export const REDEEM_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@Controller()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('payments')
  @Roles('T')
  list(@CurrentUser() user: AuthUser, @ZQuery(PaymentsQuery) query: z.infer<typeof PaymentsQuery>) {
    return this.billing.listPayments(user.tenantId, query);
  }

  @Post('payments')
  @Roles('T')
  record(@CurrentUser() user: AuthUser, @ZBody(RecordPaymentRequest) body: z.infer<typeof RecordPaymentRequest>): Promise<Payment> {
    return this.billing.recordPayment(user.tenantId, body);
  }

  @Get('billing/summary')
  @Roles('T')
  summary(@CurrentUser() user: AuthUser): Promise<BillingSummary> {
    return this.billing.summary(user.tenantId);
  }

  @Get('codes/batches')
  @Roles('T')
  batches(@CurrentUser() user: AuthUser) {
    return this.billing.listCodeBatches(user.tenantId);
  }

  @Post('codes/batches')
  @Roles('T')
  createBatch(@CurrentUser() user: AuthUser, @ZBody(CreateCodeBatchRequest) body: z.infer<typeof CreateCodeBatchRequest>) {
    return this.billing.createCodeBatch(user.tenantId, body);
  }

  @Get('wallet')
  @Roles('S')
  wallet(@CurrentUser() user: AuthUser) {
    return this.billing.wallet(user.tenantId, user.userId);
  }

  /** Per-student limit so access codes cannot be brute-forced. */
  @Post('wallet/redeem')
  @HttpCode(200)
  @Roles('S')
  @UseGuards(UserThrottlerGuard)
  @Throttle(REDEEM_LIMIT)
  redeem(@CurrentUser() user: AuthUser, @ZBody(RedeemCodeRequest) body: z.infer<typeof RedeemCodeRequest>) {
    return this.billing.redeemCode(user.tenantId, user.userId, body.code);
  }

  @Get('store')
  @Roles('S')
  store(@CurrentUser() user: AuthUser): Promise<Store> {
    return this.billing.store(user.tenantId, user.userId);
  }

  @Post('store/:courseId/buy')
  @HttpCode(200)
  @Roles('S')
  buy(@CurrentUser() user: AuthUser, @Param('courseId') courseId: string): Promise<PurchaseResult> {
    return this.billing.buyCourse(user.tenantId, user.userId, courseId);
  }

  @Post('dues/:id/pay')
  @Roles('P')
  payDue(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(PayDueRequest) body: PayDueRequest): Promise<Payment> {
    return this.billing.payDue(user.tenantId, user.userId, id, body.method);
  }
}
