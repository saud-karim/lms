import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Res } from '@nestjs/common';
import {
  Chapter, CourseDetail, CourseSummary, CreateChapterRequest, CreateCourseRequest, CreateLessonRequest, Lesson, LessonPlayer,
  LessonProgressRequest, LessonProgressState, ListQuery, ReorderRequest, UpdateChapterRequest, UpdateCourseRequest, UpdateLessonRequest,
} from '@hessa/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { sendList } from '../../shared/list';
import { ZBody, ZQuery } from '../../shared/validation/zod';
import { AuditService } from '../audit/audit.service';
import { CatalogService } from './catalog.service';

@Controller('courses')
export class CoursesController {
  constructor(private readonly catalog: CatalogService, private readonly audit: AuditService) {}

  @Get()
  @Roles('T', 'S')
  async list(@CurrentUser() user: AuthUser, @ZQuery(ListQuery) q: ListQuery, @Res({ passthrough: true }) res: Response): Promise<CourseSummary[]> {
    return sendList(res, await this.catalog.listCourses(user), q);
  }

  @Post()
  @Roles('T')
  create(@CurrentUser() user: AuthUser, @ZBody(CreateCourseRequest) body: z.infer<typeof CreateCourseRequest>): Promise<CourseDetail> {
    return this.catalog.createCourse(user.tenantId, body);
  }

  @Get(':id')
  @Roles('T', 'S')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CourseDetail> {
    return this.catalog.getCourse(user, id);
  }

  @Patch(':id')
  @Roles('T')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateCourseRequest) body: z.infer<typeof UpdateCourseRequest>): Promise<CourseDetail> {
    return this.catalog.updateCourse(user.tenantId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles('T')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    const { title } = await this.catalog.deleteCourse(user.tenantId, id);
    await this.audit.record({ tenantId: user.tenantId, actorId: user.userId, action: 'course.delete', targetType: 'course', targetId: id, meta: { title } });
  }

  @Post(':id/publish')
  @HttpCode(200)
  @Roles('T')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CourseDetail> {
    return this.catalog.publishCourse(user.tenantId, id);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Roles('T')
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CourseDetail> {
    return this.catalog.setArchived(user.tenantId, id, true);
  }

  @Post(':id/unarchive')
  @HttpCode(200)
  @Roles('T')
  unarchive(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CourseDetail> {
    return this.catalog.setArchived(user.tenantId, id, false);
  }

  @Post(':id/chapters')
  @Roles('T')
  createChapter(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(CreateChapterRequest) body: z.infer<typeof CreateChapterRequest>): Promise<Chapter> {
    return this.catalog.createChapter(user.tenantId, id, body);
  }

  @Post(':id/chapters/reorder')
  @HttpCode(200)
  @Roles('T')
  reorderChapters(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(ReorderRequest) body: ReorderRequest): Promise<Chapter[]> {
    return this.catalog.reorderChapters(user.tenantId, id, body.ids);
  }
}

@Controller('chapters')
@Roles('T')
export class ChaptersController {
  constructor(private readonly catalog: CatalogService) {}

  @Post(':id/lessons')
  createLesson(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(CreateLessonRequest) body: z.infer<typeof CreateLessonRequest>): Promise<Lesson> {
    return this.catalog.createLesson(user.tenantId, id, body);
  }

  @Post(':id/lessons/reorder')
  @HttpCode(200)
  reorderLessons(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(ReorderRequest) body: ReorderRequest): Promise<Lesson[]> {
    return this.catalog.reorderLessons(user.tenantId, id, body.ids);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateChapterRequest) body: UpdateChapterRequest): Promise<Chapter> {
    return this.catalog.updateChapter(user.tenantId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.catalog.deleteChapter(user.tenantId, id);
  }
}

/** Lesson player for enrolled students; progress is written to the enrollment domain. Teachers edit/delete lessons. */
@Controller('lessons')
@Roles('S')
export class LessonsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<LessonPlayer> {
    return this.catalog.lessonPlayer(user.tenantId, user.userId, id);
  }

  @Post(':id/progress')
  @HttpCode(200)
  progress(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(LessonProgressRequest) body: LessonProgressRequest): Promise<LessonProgressState> {
    return this.catalog.reportProgress(user.tenantId, user.userId, id, body);
  }

  @Patch(':id')
  @Roles('T')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateLessonRequest) body: UpdateLessonRequest): Promise<Lesson> {
    return this.catalog.updateLesson(user.tenantId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles('T')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.catalog.deleteLesson(user.tenantId, id);
  }
}
