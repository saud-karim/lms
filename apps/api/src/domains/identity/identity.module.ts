import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { StudentOnboardingService } from './student-onboarding.service';
import { StudentsWriteController } from './students.controller';
import { UsersModule } from './users/users.module';

@Module({
  imports: [UsersModule, TenancyModule, AttendanceModule],
  controllers: [AuthController, StudentsWriteController],
  providers: [AuthService, StudentOnboardingService],
  exports: [AuthService],
})
export class IdentityModule {}
