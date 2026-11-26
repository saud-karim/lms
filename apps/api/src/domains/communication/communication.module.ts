import { Module } from '@nestjs/common';
import { UsersModule } from '../identity/users/users.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { ConversationsController, NotificationsController } from './communication.controller';
import { CommunicationService } from './communication.service';

@Module({
  imports: [TenancyModule, UsersModule],
  controllers: [ConversationsController, NotificationsController],
  providers: [CommunicationService],
  exports: [CommunicationService],
})
export class CommunicationModule {}
