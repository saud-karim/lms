import { Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { AttachRecordingRequest, Lesson, ListQuery, LiveSession, Recording, RescheduleLiveRequest, ScheduleLiveRequest } from '@hessa/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { sendList } from '../../shared/list';
import { ZBody, ZQuery } from '../../shared/validation/zod';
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

  @Post('live-sessions/:id/cancel')
  @HttpCode(200)
  @Roles('T')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<LiveSession> {
    return this.live.cancel(user.tenantId, id);
  }

  @Post('live-sessions/:id/reschedule')
  @HttpCode(200)
  @Roles('T')
  reschedule(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(RescheduleLiveRequest) body: RescheduleLiveRequest): Promise<LiveSession> {
    return this.live.reschedule(user.tenantId, id, body);
  }

  @Get('recordings')
  @Roles('T')
  async recordings(@CurrentUser() user: AuthUser, @ZQuery(ListQuery) q: ListQuery, @Res({ passthrough: true }) res: Response): Promise<Recording[]> {
    return sendList(res, await this.live.listRecordings(user.tenantId), q);
  }

  @Post('recordings/:id/attach')
  @Roles('T')
  attach(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(AttachRecordingRequest) body: z.infer<typeof AttachRecordingRequest>): Promise<Lesson> {
    return this.live.attach(user.tenantId, id, body);
  }
}
