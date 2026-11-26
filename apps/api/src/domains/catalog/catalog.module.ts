import { Module } from '@nestjs/common';
import { BillingReadModule } from '../billing/read/billing-read.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { ChaptersController, CoursesController, LessonsController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [EnrollmentModule, BillingReadModule],
  controllers: [CoursesController, ChaptersController, LessonsController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
