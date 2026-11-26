import { Module } from '@nestjs/common';
import { UsersModule } from '../identity/users/users.module';
import { TenancyService } from './tenancy.service';

@Module({
  imports: [UsersModule],
  providers: [TenancyService],
  exports: [TenancyService],
})
export class TenancyModule {}
