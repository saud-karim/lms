import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BillingReadModule } from '../billing/read/billing-read.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { ChaptersController, CoursesController, LessonsController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [EnrollmentModule, BillingReadModule, AuditModule],
  controllers: [CoursesController, ChaptersController, LessonsController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
