import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CreateHomeworkRequest, StudentHomework, SubmitHomeworkRequest, TeacherHomework } from '@hessa/contracts';
import type { AuthUser } from '../../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../../shared/auth/decorators';
import { ZBody } from '../../../shared/validation/zod';
import { HomeworkService } from './homework.service';

@Controller('homework')
export class HomeworkController {
  constructor(private readonly homework: HomeworkService) {}

  @Get()
  @Roles('T')
  list(@CurrentUser() user: AuthUser): Promise<TeacherHomework[]> {
    return this.homework.listForTeacher(user.tenantId);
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
