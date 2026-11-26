import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { CatalogModule } from '../catalog/catalog.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { UsersModule } from '../identity/users/users.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { OnlinePaymentsController } from './online/online-payments.controller';
import { OnlinePaymentsService } from './online/online-payments.service';
import { PAYMENT_GATEWAY } from './online/payment-gateway';
import { createPaymentGateway } from './online/payment-gateway.factory';

@Module({
  imports: [UsersModule, TenancyModule, CatalogModule, AttendanceModule, EnrollmentModule],
  controllers: [BillingController, OnlinePaymentsController],
  providers: [BillingService, OnlinePaymentsService, { provide: PAYMENT_GATEWAY, useFactory: createPaymentGateway }],
  exports: [BillingService],
})
export class BillingModule {}
