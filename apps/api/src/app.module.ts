import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AssessmentModule } from './domains/assessment/assessment.module';
import { AttendanceModule } from './domains/attendance/attendance.module';
import { AuditModule } from './domains/audit/audit.module';
import { BillingModule } from './domains/billing/billing.module';
import { CatalogModule } from './domains/catalog/catalog.module';
import { CommunicationModule } from './domains/communication/communication.module';
import { EnrollmentModule } from './domains/enrollment/enrollment.module';
import { IdentityModule } from './domains/identity/identity.module';
import { LiveModule } from './domains/live/live.module';
import { ReportingModule } from './domains/reporting/reporting.module';
import { TenancyModule } from './domains/tenancy/tenancy.module';
import { JwtAuthGuard, PasswordChangeRequiredGuard, RolesGuard } from './shared/auth/guards';
import { SharedModule } from './shared/shared.module';

@Module({
  imports: [
    SharedModule,
    IdentityModule, TenancyModule, CatalogModule, EnrollmentModule, AssessmentModule,
    LiveModule, AttendanceModule, BillingModule, CommunicationModule, ReportingModule, AuditModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PasswordChangeRequiredGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
