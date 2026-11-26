import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { AttachRecordingRequest, Lesson, LiveSession, Recording, ScheduleLiveRequest } from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { LiveService } from './live.service';

@Controller()
export class LiveController {
  constructor(private readonly live: LiveService) {}

  @Get('live-sessions')
  @Roles('T', 'S')
  list(@CurrentUser() user: AuthUser): Promise<LiveSession[]> {
    return this.live.list(user);
  }

  @Post('live-sessions')
  @Roles('T')
  schedule(@CurrentUser() user: AuthUser, @ZBody(ScheduleLiveRequest) body: z.infer<typeof ScheduleLiveRequest>): Promise<LiveSession> {
    return this.live.schedule(user.tenantId, body);
  }

  @Post('live-sessions/:id/start')
  @HttpCode(200)
  @Roles('T')
  start(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<LiveSession> {
    return this.live.start(user.tenantId, id);
  }

  @Post('live-sessions/:id/end')
  @HttpCode(200)
  @Roles('T')
  end(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<Recording> {
    return this.live.end(user.tenantId, id);
  }

  @Get('recordings')
  @Roles('T')
  recordings(@CurrentUser() user: AuthUser): Promise<Recording[]> {
    return this.live.listRecordings(user.tenantId);
  }

  @Post('recordings/:id/attach')
  @Roles('T')
  attach(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(AttachRecordingRequest) body: z.infer<typeof AttachRecordingRequest>): Promise<Lesson> {
    return this.live.attach(user.tenantId, id, body);
  }
}
