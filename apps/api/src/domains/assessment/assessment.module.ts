import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { CatalogModule } from '../catalog/catalog.module';
import { CommunicationModule } from '../communication/communication.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { UsersModule } from '../identity/users/users.module';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';
import { HomeworkController } from './homework/homework.controller';
import { HomeworkService } from './homework/homework.service';

@Module({
  imports: [CatalogModule, EnrollmentModule, UsersModule, CommunicationModule, AuditModule],
  controllers: [AssessmentController, HomeworkController],
  providers: [AssessmentService, HomeworkService],
  exports: [AssessmentService, HomeworkService],
})
export class AssessmentModule {}
