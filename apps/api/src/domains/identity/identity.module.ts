import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { SmsSender, smsSenderFactory } from '../../shared/sms/sms-sender';
import { AttendanceModule } from '../attendance/attendance.module';
import { AuditModule } from '../audit/audit.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset/password-reset.service';
import { StudentAdminService } from './student-admin.service';
import { StudentOnboardingService } from './student-onboarding.service';
import { StudentsWriteController } from './students.controller';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    UsersModule, TenancyModule, AttendanceModule, AuditModule,
    // Limits are set per route with @Throttle; the guard is only applied to the public auth routes.
    ThrottlerModule.forRoot({ throttlers: [{ limit: 10, ttl: 60_000 }], errorMessage: 'طلبات كتير ورا بعض — استنى شوية وجرّب تاني' }),
  ],
  controllers: [AuthController, StudentsWriteController],
  providers: [AuthService, StudentOnboardingService, StudentAdminService, PasswordResetService, { provide: SmsSender, useFactory: smsSenderFactory }],
  exports: [AuthService],
})
export class IdentityModule {}
