import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  ChatMessage, ConversationSummary, ConversationThread, MessageRecipient, NotificationList, SendMessageRequest, StartConversationRequest,
} from '@hessa/contracts';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { CommunicationService } from './communication.service';

@Controller('conversations')
@Roles('T', 'S', 'P')
export class ConversationsController {
  constructor(private readonly communication: CommunicationService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<ConversationSummary[]> {
    return this.communication.listConversations(user);
  }

  @Get('recipients')
  @Roles('T')
  recipients(@CurrentUser() user: AuthUser, @Query('search') search?: string): Promise<MessageRecipient[]> {
    return this.communication.messageRecipients(user.tenantId, typeof search === 'string' ? search.slice(0, 60) : '');
  }

  @Post()
  start(@CurrentUser() user: AuthUser, @ZBody(StartConversationRequest) body: StartConversationRequest): Promise<ConversationThread> {
    return this.communication.startConversation(user, body);
  }

  @Get(':id/messages')
  thread(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<ConversationThread> {
    return this.communication.thread(user, id);
  }

  @Post(':id/messages')
  send(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(SendMessageRequest) body: SendMessageRequest): Promise<ChatMessage> {
    return this.communication.send(user, id, body.body);
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly communication: CommunicationService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<NotificationList> {
    return this.communication.listNotifications(user.tenantId, user.userId);
  }

  @Post('read-all')
  @HttpCode(204)
  readAll(@CurrentUser() user: AuthUser): Promise<void> {
    return this.communication.markAllRead(user.tenantId, user.userId);
  }

  @Post(':id/read')
  @HttpCode(204)
  read(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.communication.markRead(user.tenantId, user.userId, id);
  }
}
