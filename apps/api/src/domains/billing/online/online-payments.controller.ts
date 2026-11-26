import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { SandboxCompleteRequest, StartDueCheckoutRequest, StartTopupRequest, type CheckoutStart, type PaymentIntentStatus } from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../../shared/auth/auth-user';
import { CurrentUser, Public, Roles } from '../../../shared/auth/decorators';
import { ZBody } from '../../../shared/validation/zod';
import { OnlinePaymentsService } from './online-payments.service';

@Controller()
export class OnlinePaymentsController {
  constructor(private readonly online: OnlinePaymentsService) {}

  @Post('dues/:id/checkout')
  @Roles('P')
  startDue(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(StartDueCheckoutRequest) body: StartDueCheckoutRequest): Promise<CheckoutStart> {
    return this.online.startDueCheckout(user.tenantId, user.userId, id, body.method);
  }

  @Post('wallet/topup/checkout')
  @Roles('S')
  startTopup(@CurrentUser() user: AuthUser, @ZBody(StartTopupRequest) body: StartTopupRequest): Promise<CheckoutStart> {
    return this.online.startTopupCheckout(user.tenantId, user.userId, body);
  }

  @Get('payments/online/:id')
  @Roles('S', 'P')
  status(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<PaymentIntentStatus> {
    return this.online.status(user.tenantId, user.userId, id);
  }

  /** Paymob "transaction processed callback". No JWT: trust comes from the HMAC only. */
  @Post('payments/paymob/webhook')
  @Public()
  @HttpCode(200)
  webhook(@Body() body: unknown, @Query('hmac') hmac?: string) {
    return this.online.handleWebhook(body, hmac);
  }

  @Post('payments/sandbox/:id')
  @Public()
  @HttpCode(200)
  sandbox(@Param('id') id: string, @ZBody(SandboxCompleteRequest) body: z.infer<typeof SandboxCompleteRequest>) {
    return this.online.sandboxCallback(id, body.success);
  }
}
