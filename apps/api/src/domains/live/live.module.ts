import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { CommunicationModule } from '../communication/communication.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { LiveController } from './live.controller';
import { LiveService } from './live.service';

@Module({
  imports: [CatalogModule, EnrollmentModule, TenancyModule, CommunicationModule],
  controllers: [LiveController],
  providers: [LiveService],
  exports: [LiveService],
})
export class LiveModule {}
