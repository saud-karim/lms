import { Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  Chapter, CourseDetail, CourseSummary, CreateChapterRequest, CreateCourseRequest, CreateLessonRequest, Lesson, LessonPlayer,
  LessonProgressRequest, LessonProgressState, UpdateCourseRequest,
} from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { CatalogService } from './catalog.service';

@Controller('courses')
export class CoursesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @Roles('T', 'S')
  list(@CurrentUser() user: AuthUser): Promise<CourseSummary[]> {
    return this.catalog.listCourses(user);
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

  @Post(':id/publish')
  @HttpCode(200)
  @Roles('T')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CourseDetail> {
    return this.catalog.publishCourse(user.tenantId, id);
  }

  @Post(':id/chapters')
  @Roles('T')
  createChapter(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(CreateChapterRequest) body: z.infer<typeof CreateChapterRequest>): Promise<Chapter> {
    return this.catalog.createChapter(user.tenantId, id, body);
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
}

/** Lesson player for enrolled students; progress is written to the enrollment domain. */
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
}
