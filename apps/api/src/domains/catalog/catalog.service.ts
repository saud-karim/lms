import { Injectable } from '@nestjs/common';
import {
  Chapter, CourseDetail, CourseSummary, CreateChapterRequest, CreateCourseRequest, CreateLessonRequest, Lesson, LessonPlayer,
  LessonProgressRequest, LessonProgressState, StoreCourse, UpdateCourseRequest,
} from '@hessa/contracts';
import type { Course, Lesson as LessonRow } from '@prisma/client';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CourseRevenueReader } from '../billing/read/course-revenue.reader';
import { EnrollmentService } from '../enrollment/enrollment.service';

export interface CourseBrief { id: string; title: string; coverSymbol: string; coverColor: string }
export interface LessonInfo { id: string; title: string; courseId: string }

const toLesson = (l: LessonRow, views: number): Lesson => ({
  id: l.id, chapterId: l.chapterId, title: l.title, type: l.type, position: l.position,
  durationSec: l.durationSec, maxViews: l.maxViews, state: l.state, views,
});

/** Owns Course, Chapter, Lesson and publish state. */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollment: EnrollmentService,
    private readonly revenue: CourseRevenueReader,
    private readonly clock: Clock,
  ) {}

  /** Teachers see every course of the tenant; students only their enrolled, published ones. */
  async listCourses(user: AuthUser): Promise<CourseSummary[]> {
    let courses: Course[];
    if (user.role === 'STUDENT') {
      const ids = await this.enrollment.courseIdsForStudent(user.tenantId, user.userId);
      courses = await this.prisma.course.findMany({ where: { tenantId: user.tenantId, id: { in: ids }, state: 'PUBLISHED' }, orderBy: { createdAt: 'asc' } });
    } else {
      courses = await this.prisma.course.findMany({ where: { tenantId: user.tenantId }, orderBy: { createdAt: 'asc' } });
    }
    return this.toSummaries(user.tenantId, courses);
  }

  async getCourse(user: AuthUser, courseId: string): Promise<CourseDetail> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, tenantId: user.tenantId } });
    if (!course) throw Errors.notFound('الكورس');
    if (user.role === 'STUDENT') {
      const enrolled = await this.enrollment.isEnrolled(user.tenantId, courseId, user.userId);
      if (!enrolled || course.state !== 'PUBLISHED') throw Errors.notFound('الكورس');
      return this.buildDetail(course, user.userId);
    }
    return this.buildDetail(course);
  }

  async createCourse(tenantId: string, dto: z.infer<typeof CreateCourseRequest>): Promise<CourseDetail> {
    const course = await this.prisma.course.create({
      data: {
        tenantId, title: dto.title, grade: dto.grade, description: dto.description, pricePiastres: dto.pricePiastres,
        billing: dto.billing, coverSymbol: dto.coverSymbol, coverColor: dto.coverColor, state: 'DRAFT', rating: null,
      },
    });
    return this.buildDetail(course);
  }

  async updateCourse(tenantId: string, courseId: string, dto: z.infer<typeof UpdateCourseRequest>): Promise<CourseDetail> {
    await this.requireCourse(tenantId, courseId);
    await this.prisma.course.updateMany({ where: { id: courseId, tenantId }, data: { ...dto, updatedAt: this.clock.now() } });
    return this.buildDetail(await this.requireCourse(tenantId, courseId));
  }

  async publishCourse(tenantId: string, courseId: string): Promise<CourseDetail> {
    await this.requireCourse(tenantId, courseId);
    await this.prisma.course.updateMany({ where: { id: courseId, tenantId }, data: { state: 'PUBLISHED', updatedAt: this.clock.now() } });
    return this.buildDetail(await this.requireCourse(tenantId, courseId));
  }

  async createChapter(tenantId: string, courseId: string, dto: z.infer<typeof CreateChapterRequest>): Promise<Chapter> {
    await this.requireCourse(tenantId, courseId);
    const position = (await this.prisma.chapter.count({ where: { tenantId, courseId } })) + 1;
    const ch = await this.prisma.chapter.create({ data: { tenantId, courseId, title: dto.title, position } });
    return { id: ch.id, courseId: ch.courseId, title: ch.title, position: ch.position, lessons: [] };
  }

  async createLesson(tenantId: string, chapterId: string, dto: z.infer<typeof CreateLessonRequest>): Promise<Lesson> {
    const chapter = await this.prisma.chapter.findFirst({ where: { id: chapterId, tenantId } });
    if (!chapter) throw Errors.notFound('الفصل');
    const position = (await this.prisma.lesson.count({ where: { tenantId, chapterId } })) + 1;
    const lesson = await this.prisma.lesson.create({
      data: {
        tenantId, chapterId, title: dto.title, type: dto.type, position,
        durationSec: dto.durationSec, maxViews: dto.maxViews, state: 'PUBLISHED',
      },
    });
    await this.prisma.course.updateMany({ where: { id: chapter.courseId, tenantId }, data: { updatedAt: this.clock.now() } });
    return toLesson(lesson, 0);
  }

  /** Used by the live domain: an attached recording becomes a LIVE_RECORDING lesson (no view limit). */
  addRecordingLesson(tenantId: string, chapterId: string, title: string, durationSec: number): Promise<Lesson> {
    return this.createLesson(tenantId, chapterId, { title, type: 'LIVE_RECORDING', durationSec, maxViews: null });
  }

  // ── lesson player (students, enrolled + published only) ──

  async lessonPlayer(tenantId: string, studentId: string, lessonId: string): Promise<LessonPlayer> {
    const { lesson, chapter, course } = await this.requirePlayableLesson(tenantId, studentId, lessonId);
    const siblings = await this.prisma.lesson.findMany({ where: { tenantId, chapterId: chapter.id, state: 'PUBLISHED' }, orderBy: { position: 'asc' } });
    const [done, progress] = await Promise.all([
      this.enrollment.completedLessonIds(tenantId, studentId, siblings.map((l) => l.id)),
      this.enrollment.progressFor(tenantId, lesson.id, studentId, lesson.maxViews),
    ]);
    return {
      lesson: { id: lesson.id, title: lesson.title, type: lesson.type, durationSec: lesson.durationSec, maxViews: lesson.maxViews },
      course: { id: course.id, title: course.title },
      chapter: { id: chapter.id, title: chapter.title },
      siblings: siblings.map((l) => ({ id: l.id, title: l.title, type: l.type, durationSec: l.durationSec, completed: done.has(l.id) })),
      progress,
    };
  }

  async reportProgress(tenantId: string, studentId: string, lessonId: string, dto: LessonProgressRequest): Promise<LessonProgressState> {
    const { lesson } = await this.requirePlayableLesson(tenantId, studentId, lessonId);
    return this.enrollment.recordProgress(tenantId, studentId, lesson, dto, this.clock.now());
  }

  /** 404 unless the lesson is published, in a published course of this tenant, and the student is enrolled. */
  private async requirePlayableLesson(tenantId: string, studentId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findFirst({ where: { id: lessonId, tenantId, state: 'PUBLISHED' } });
    const chapter = lesson ? await this.prisma.chapter.findFirst({ where: { id: lesson.chapterId, tenantId } }) : null;
    const course = chapter ? await this.prisma.course.findFirst({ where: { id: chapter.courseId, tenantId, state: 'PUBLISHED' } }) : null;
    if (!lesson || !chapter || !course || !(await this.enrollment.isEnrolled(tenantId, course.id, studentId))) throw Errors.notFound('الدرس');
    return { lesson, chapter, course };
  }

  /** Published courses of the tenant, excluding the given ids (the student's store). */
  async publishedCoursesExcept(tenantId: string, excludeIds: string[]): Promise<StoreCourse[]> {
    const rows = await this.prisma.course.findMany({ where: { tenantId, state: 'PUBLISHED', id: { notIn: excludeIds } }, orderBy: { createdAt: 'asc' } });
    const lessons = await this.lessonCountsByCourse(tenantId, rows.map((c) => c.id));
    return rows.map((c) => ({
      id: c.id, title: c.title, grade: c.grade, description: c.description, coverSymbol: c.coverSymbol, coverColor: c.coverColor,
      pricePiastres: c.pricePiastres, billing: c.billing, lessonsCount: lessons.get(c.id) ?? 0,
    }));
  }

  async requirePublishedCourse(tenantId: string, courseId: string): Promise<Course> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, tenantId, state: 'PUBLISHED' } });
    if (!course) throw Errors.notFound('الكورس');
    return course;
  }

  async requireCourse(tenantId: string, courseId: string): Promise<Course> {
    const course = await this.prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) throw Errors.notFound('الكورس');
    return course;
  }

  async courseTitles(tenantId: string, ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.course.findMany({ where: { tenantId, id: { in: ids } } });
    return new Map(rows.map((c) => [c.id, c.title]));
  }

  async coursesBrief(tenantId: string, ids: string[]): Promise<CourseBrief[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.course.findMany({ where: { tenantId, id: { in: ids }, state: 'PUBLISHED' }, orderBy: { createdAt: 'asc' } });
    return rows.map((c) => ({ id: c.id, title: c.title, coverSymbol: c.coverSymbol, coverColor: c.coverColor }));
  }

  async lessonCountsByCourse(tenantId: string, courseIds: string[]): Promise<Map<string, number>> {
    if (courseIds.length === 0) return new Map();
    const chapters = await this.prisma.chapter.findMany({ where: { tenantId, courseId: { in: courseIds } } });
    const lessons = chapters.length
      ? await this.prisma.lesson.findMany({ where: { tenantId, chapterId: { in: chapters.map((c) => c.id) } } })
      : [];
    const courseOf = new Map(chapters.map((c) => [c.id, c.courseId]));
    const out = new Map<string, number>();
    for (const l of lessons) {
      const cid = courseOf.get(l.chapterId);
      if (cid) out.set(cid, (out.get(cid) ?? 0) + 1);
    }
    return out;
  }

  async lessonsInfo(tenantId: string, lessonIds: string[]): Promise<LessonInfo[]> {
    if (lessonIds.length === 0) return [];
    const lessons = await this.prisma.lesson.findMany({ where: { tenantId, id: { in: lessonIds } } });
    const chapters = await this.prisma.chapter.findMany({ where: { tenantId, id: { in: lessons.map((l) => l.chapterId) } } });
    const courseOf = new Map(chapters.map((c) => [c.id, c.courseId]));
    return lessons.map((l) => ({ id: l.id, title: l.title, courseId: courseOf.get(l.chapterId) ?? '' }));
  }

  /** Lesson → course map for a set of courses (used for progress percentages). */
  async lessonCourseMap(tenantId: string, courseIds: string[]): Promise<Map<string, string>> {
    if (courseIds.length === 0) return new Map();
    const chapters = await this.prisma.chapter.findMany({ where: { tenantId, courseId: { in: courseIds } } });
    if (chapters.length === 0) return new Map();
    const lessons = await this.prisma.lesson.findMany({ where: { tenantId, chapterId: { in: chapters.map((c) => c.id) } } });
    const courseOf = new Map(chapters.map((c) => [c.id, c.courseId]));
    return new Map(lessons.map((l) => [l.id, courseOf.get(l.chapterId) ?? '']));
  }

  private async toSummaries(tenantId: string, courses: Course[]): Promise<CourseSummary[]> {
    const ids = courses.map((c) => c.id);
    const [students, revenue, lessons] = await Promise.all([
      this.enrollment.studentCountsByCourse(tenantId, ids),
      this.revenue.monthRevenueByCourse(tenantId, ids, this.clock.now()),
      this.lessonCountsByCourse(tenantId, ids),
    ]);
    return courses.map((c) => this.toSummary(c, students.get(c.id) ?? 0, lessons.get(c.id) ?? 0, revenue.get(c.id) ?? 0));
  }

  private toSummary(c: Course, studentsCount: number, lessonsCount: number, monthRevenuePiastres: number): CourseSummary {
    return {
      id: c.id, title: c.title, grade: c.grade, coverSymbol: c.coverSymbol, coverColor: c.coverColor,
      pricePiastres: c.pricePiastres, billing: c.billing, state: c.state, studentsCount, lessonsCount,
      rating: c.rating, monthRevenuePiastres, updatedAt: c.updatedAt.toISOString(),
    };
  }

  private async buildDetail(course: Course, studentId?: string): Promise<CourseDetail> {
    const tenantId = course.tenantId;
    const chapters = await this.prisma.chapter.findMany({ where: { tenantId, courseId: course.id }, orderBy: { position: 'asc' } });
    const allLessons = chapters.length
      ? await this.prisma.lesson.findMany({ where: { tenantId, chapterId: { in: chapters.map((c) => c.id) } }, orderBy: { position: 'asc' } })
      : [];
    const lessons = studentId ? allLessons.filter((l) => l.state === 'PUBLISHED') : allLessons;
    const [views, students, revenue] = await Promise.all([
      this.enrollment.viewsByLesson(tenantId, lessons.map((l) => l.id), studentId),
      this.enrollment.studentCountsByCourse(tenantId, [course.id]),
      this.revenue.monthRevenueByCourse(tenantId, [course.id], this.clock.now()),
    ]);
    const summary = this.toSummary(course, students.get(course.id) ?? 0, allLessons.length, revenue.get(course.id) ?? 0);
    return {
      ...summary,
      description: course.description,
      chapters: chapters.map((ch) => ({
        id: ch.id, courseId: ch.courseId, title: ch.title, position: ch.position,
        lessons: lessons.filter((l) => l.chapterId === ch.id).map((l) => toLesson(l, views.get(l.id) ?? 0)),
      })),
    };
  }
}
