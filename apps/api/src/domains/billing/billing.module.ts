import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { CatalogModule } from '../catalog/catalog.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { UsersModule } from '../identity/users/users.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [UsersModule, TenancyModule, CatalogModule, AttendanceModule, EnrollmentModule],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
