import { Module } from '@nestjs/common';
import { AssessmentModule } from '../assessment/assessment.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { BillingModule } from '../billing/billing.module';
import { CatalogModule } from '../catalog/catalog.module';
import { CommunicationModule } from '../communication/communication.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { UsersModule } from '../identity/users/users.module';
import { LiveModule } from '../live/live.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { ReportsController, StudentsReadController } from './reporting.controller';
import { ReportingService } from './reporting.service';
import { StudentRecordsService } from './student-records.service';

@Module({
  imports: [
    TenancyModule, UsersModule, AttendanceModule, AssessmentModule, BillingModule,
    CatalogModule, EnrollmentModule, LiveModule, CommunicationModule,
  ],
  controllers: [ReportsController, StudentsReadController],
  providers: [ReportingService, StudentRecordsService],
  exports: [ReportingService],
})
export class ReportingModule {}
