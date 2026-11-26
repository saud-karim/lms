import { Module } from '@nestjs/common';
import { UsersModule } from '../identity/users/users.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';

@Module({
  imports: [TenancyModule, UsersModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
