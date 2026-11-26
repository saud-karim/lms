import { Injectable } from '@nestjs/common';
import type { LessonProgressRequest, LessonProgressState } from '@hessa/contracts';
import type { Enrollment, EnrollmentSource, LessonProgress, Prisma } from '@prisma/client';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';

/** Owns Enrollment and LessonProgress. */
@Injectable()
export class EnrollmentService {
  constructor(private readonly prisma: PrismaService) {}

  /** Idempotent: enrolling twice returns the existing enrollment. */
  async enroll(tenantId: string, courseId: string, studentId: string, source: EnrollmentSource, tx?: Prisma.TransactionClient): Promise<Enrollment> {
    const db = tx ?? this.prisma;
    const existing = await db.enrollment.findFirst({ where: { tenantId, courseId, studentId } });
    if (existing) return existing;
    return db.enrollment.create({ data: { tenantId, courseId, studentId, source } });
  }

  /** Creates the enrollment inside the caller's transaction; false if it already existed. */
  async enrollIfNew(tenantId: string, courseId: string, studentId: string, source: EnrollmentSource, tx: Prisma.TransactionClient): Promise<boolean> {
    if (await tx.enrollment.findFirst({ where: { tenantId, courseId, studentId } })) return false;
    await tx.enrollment.create({ data: { tenantId, courseId, studentId, source } });
    return true;
  }

  async studentIdsForCourse(tenantId: string, courseId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({ where: { tenantId, courseId } });
    return rows.map((r) => r.studentId);
  }

  async isEnrolled(tenantId: string, courseId: string, studentId: string): Promise<boolean> {
    return (await this.prisma.enrollment.count({ where: { tenantId, courseId, studentId } })) > 0;
  }

  async courseIdsForStudent(tenantId: string, studentId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({ where: { tenantId, studentId } });
    return rows.map((r) => r.courseId);
  }

  async allEnrollments(tenantId: string): Promise<{ studentId: string; courseId: string }[]> {
    const rows = await this.prisma.enrollment.findMany({ where: { tenantId } });
    return rows.map((r) => ({ studentId: r.studentId, courseId: r.courseId }));
  }

  async studentCountsByCourse(tenantId: string, courseIds: string[]): Promise<Map<string, number>> {
    if (courseIds.length === 0) return new Map();
    const rows = await this.prisma.enrollment.findMany({ where: { tenantId, courseId: { in: courseIds } } });
    const out = new Map<string, number>();
    for (const r of rows) out.set(r.courseId, (out.get(r.courseId) ?? 0) + 1);
    return out;
  }

  /** Views per lesson — all students' total, or one student's own views. */
  async viewsByLesson(tenantId: string, lessonIds: string[], studentId?: string): Promise<Map<string, number>> {
    if (lessonIds.length === 0) return new Map();
    const rows = await this.prisma.lessonProgress.findMany({
      where: { tenantId, lessonId: { in: lessonIds }, ...(studentId ? { studentId } : {}) },
    });
    const out = new Map<string, number>();
    for (const r of rows) out.set(r.lessonId, (out.get(r.lessonId) ?? 0) + r.views);
    return out;
  }

  progressForStudent(tenantId: string, studentId: string): Promise<LessonProgress[]> {
    return this.prisma.lessonProgress.findMany({ where: { tenantId, studentId }, orderBy: { lastViewedAt: 'desc' } });
  }

  async progressFor(tenantId: string, lessonId: string, studentId: string, maxViews: number | null): Promise<LessonProgressState> {
    const row = await this.prisma.lessonProgress.findFirst({ where: { tenantId, lessonId, studentId } });
    return toState(row, maxViews);
  }

  async completedLessonIds(tenantId: string, studentId: string, lessonIds: string[]): Promise<Set<string>> {
    if (lessonIds.length === 0) return new Set();
    const rows = await this.prisma.lessonProgress.findMany({ where: { tenantId, studentId, lessonId: { in: lessonIds }, completed: true } });
    return new Set(rows.map((r) => r.lessonId));
  }

  /** Completed lessons per student (tenant-wide), used for leaderboard points. */
  async completedCountsByStudent(tenantId: string): Promise<Map<string, number>> {
    const rows = await this.prisma.lessonProgress.findMany({ where: { tenantId, completed: true } });
    const out = new Map<string, number>();
    for (const r of rows) out.set(r.studentId, (out.get(r.studentId) ?? 0) + 1);
    return out;
  }

  /**
   * Records playback. newView counts one view against the lesson's maxViews (rejected once exhausted).
   * Position and percentage only move forward; completion is sticky (explicit, or >= 90% watched).
   */
  async recordProgress(
    tenantId: string, studentId: string, lesson: { id: string; durationSec: number | null; maxViews: number | null },
    dto: LessonProgressRequest, now: Date,
  ): Promise<LessonProgressState> {
    const existing = await this.prisma.lessonProgress.findFirst({ where: { tenantId, lessonId: lesson.id, studentId } });
    const views = existing?.views ?? 0;
    if (dto.newView && lesson.maxViews !== null && views >= lesson.maxViews) {
      throw Errors.conflict('VIEW_LIMIT_REACHED', 'خلصت عدد المشاهدات المسموحة للدرس ده');
    }
    const duration = lesson.durationSec ?? 0;
    const position = duration > 0 ? Math.min(dto.positionSec, duration) : dto.positionSec;
    const pct = duration > 0 ? Math.min(100, Math.round((position / duration) * 100)) : dto.completed ? 100 : 0;
    const completed = (existing?.completed ?? false) || dto.completed || pct >= 90;
    const data = {
      views: views + (dto.newView ? 1 : 0),
      positionSec: Math.max(existing?.positionSec ?? 0, position),
      progressPct: completed ? 100 : Math.max(existing?.progressPct ?? 0, pct),
      completed,
      lastViewedAt: now,
    };
    if (existing) {
      await this.prisma.lessonProgress.updateMany({ where: { id: existing.id, tenantId }, data });
      return toState({ ...existing, ...data }, lesson.maxViews);
    }
    const row = await this.prisma.lessonProgress.create({ data: { tenantId, lessonId: lesson.id, studentId, ...data } });
    return toState(row, lesson.maxViews);
  }
}

function toState(row: Pick<LessonProgress, 'views' | 'positionSec' | 'progressPct' | 'completed'> | null, maxViews: number | null): LessonProgressState {
  const views = row?.views ?? 0;
  return {
    views, viewsLeft: maxViews === null ? null : Math.max(0, maxViews - views),
    positionSec: row?.positionSec ?? 0, progressPct: row?.progressPct ?? 0, completed: row?.completed ?? false,
  };
}
