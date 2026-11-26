import { Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { CreateHomeworkRequest, ListQuery, StudentHomework, SubmitHomeworkRequest, TeacherHomework } from '@hessa/contracts';
import type { Response } from 'express';
import type { AuthUser } from '../../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../../shared/auth/decorators';
import { sendList } from '../../../shared/list';
import { ZBody, ZQuery } from '../../../shared/validation/zod';
import { HomeworkService } from './homework.service';

@Controller('homework')
export class HomeworkController {
  constructor(private readonly homework: HomeworkService) {}

  @Get()
  @Roles('T')
  async list(@CurrentUser() user: AuthUser, @ZQuery(ListQuery) q: ListQuery, @Res({ passthrough: true }) res: Response): Promise<TeacherHomework[]> {
    return sendList(res, await this.homework.listForTeacher(user.tenantId), q);
  }

  @Post()
  @Roles('T')
  create(@CurrentUser() user: AuthUser, @ZBody(CreateHomeworkRequest) body: CreateHomeworkRequest): Promise<TeacherHomework> {
    return this.homework.create(user.tenantId, body);
  }

  @Get('mine')
  @Roles('S')
  mine(@CurrentUser() user: AuthUser): Promise<StudentHomework[]> {
    return this.homework.listForStudent(user.tenantId, user.userId);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @Roles('S')
  submit(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(SubmitHomeworkRequest) body: SubmitHomeworkRequest): Promise<StudentHomework> {
    return this.homework.submit(user.tenantId, user.userId, id, body.body);
  }
}
