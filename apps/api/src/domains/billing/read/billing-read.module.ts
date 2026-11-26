import { Module } from '@nestjs/common';
import { CourseRevenueReader } from './course-revenue.reader';

@Module({
  providers: [CourseRevenueReader],
  exports: [CourseRevenueReader],
})
export class BillingReadModule {}
