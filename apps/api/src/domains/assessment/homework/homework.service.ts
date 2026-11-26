import { Injectable } from '@nestjs/common';
import type { CreateHomeworkRequest, StudentHomework, TeacherHomework } from '@hessa/contracts';
import type { Homework } from '@prisma/client';
import { Clock } from '../../../shared/clock';
import { Errors } from '../../../shared/errors/domain-error';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { CatalogService } from '../../catalog/catalog.service';
import { CommunicationService } from '../../communication/communication.service';
import { EnrollmentService } from '../../enrollment/enrollment.service';

export interface HomeworkRef { id: string; courseId: string; title: string; dueAt: Date }
export interface HomeworkSubmissionRef { homeworkId: string; studentId: string; submittedAt: Date }

/** Homework of the student's courses; one that is past due without a submission is missing. */
export function homeworkStatus(courseIds: Set<string>, homework: HomeworkRef[], submittedIds: Set<string>, now: Date) {
  const relevant = homework.filter((h) => courseIds.has(h.courseId));
  const missing = relevant.filter((h) => h.dueAt < now && !submittedIds.has(h.id)).length;
  return { relevant, missing };
}

/** Owns Homework and HomeworkSubmission (assessment domain). */
@Injectable()
export class HomeworkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly enrollment: EnrollmentService,
    private readonly communication: CommunicationService,
    private readonly clock: Clock,
  ) {}

  async listForTeacher(tenantId: string): Promise<TeacherHomework[]> {
    const rows = await this.prisma.homework.findMany({ where: { tenantId }, orderBy: { dueAt: 'desc' } });
    return this.toTeacher(tenantId, rows);
  }

  async create(tenantId: string, dto: CreateHomeworkRequest): Promise<TeacherHomework> {
    const course = await this.catalog.requireCourse(tenantId, dto.courseId);
    const dueAt = new Date(dto.dueAt);
    if (Number.isNaN(dueAt.getTime())) throw Errors.invalid('VALIDATION_ERROR', 'ميعاد التسليم غير صالح');
    const row = await this.prisma.homework.create({
      data: { tenantId, courseId: course.id, title: dto.title, description: dto.description, dueAt, createdAt: this.clock.now() },
    });
    const students = await this.enrollment.studentIdsForCourse(tenantId, course.id);
    await this.communication.notifyMany(tenantId, students, 'واجب جديد', `${dto.title}، ${course.title}`);
    return (await this.toTeacher(tenantId, [row]))[0];
  }

  async listForStudent(tenantId: string, studentId: string): Promise<StudentHomework[]> {
    const courseIds = await this.enrollment.courseIdsForStudent(tenantId, studentId);
    if (courseIds.length === 0) return [];
    const rows = await this.prisma.homework.findMany({ where: { tenantId, courseId: { in: courseIds } }, orderBy: { dueAt: 'asc' } });
    return this.toStudent(tenantId, studentId, rows);
  }

  async submit(tenantId: string, studentId: string, homeworkId: string, body: string): Promise<StudentHomework> {
    const hw = await this.prisma.homework.findFirst({ where: { id: homeworkId, tenantId } });
    if (!hw || !(await this.enrollment.isEnrolled(tenantId, hw.courseId, studentId))) throw Errors.notFound('الواجب');
    const existing = await this.prisma.homeworkSubmission.findFirst({ where: { tenantId, homeworkId, studentId } });
    if (existing) throw Errors.conflict('HOMEWORK_ALREADY_SUBMITTED', 'الواجب ده اتسلّم قبل كده');
    await this.prisma.homeworkSubmission.create({ data: { tenantId, homeworkId, studentId, body: body.trim(), submittedAt: this.clock.now() } });
    return (await this.toStudent(tenantId, studentId, [hw]))[0];
  }

  // ── read side for reporting ──

  async refs(tenantId: string): Promise<HomeworkRef[]> {
    const rows = await this.prisma.homework.findMany({ where: { tenantId }, orderBy: { dueAt: 'asc' } });
    return rows.map((h) => ({ id: h.id, courseId: h.courseId, title: h.title, dueAt: h.dueAt }));
  }

  async submissions(tenantId: string, studentId?: string): Promise<HomeworkSubmissionRef[]> {
    const rows = await this.prisma.homeworkSubmission.findMany({ where: { tenantId, ...(studentId ? { studentId } : {}) } });
    return rows.map((s) => ({ homeworkId: s.homeworkId, studentId: s.studentId, submittedAt: s.submittedAt }));
  }

  private async toTeacher(tenantId: string, rows: Homework[]): Promise<TeacherHomework[]> {
    if (rows.length === 0) return [];
    const courseIds = [...new Set(rows.map((h) => h.courseId))];
    const [titles, assigned, subs] = await Promise.all([
      this.catalog.courseTitles(tenantId, courseIds),
      this.enrollment.studentCountsByCourse(tenantId, courseIds),
      this.prisma.homeworkSubmission.findMany({ where: { tenantId, homeworkId: { in: rows.map((h) => h.id) } } }),
    ]);
    const now = this.clock.now();
    return rows.map((h) => ({
      id: h.id, courseId: h.courseId, courseTitle: titles.get(h.courseId) ?? '', title: h.title, description: h.description,
      dueAt: h.dueAt.toISOString(), submissions: subs.filter((s) => s.homeworkId === h.id).length,
      assigned: assigned.get(h.courseId) ?? 0, late: h.dueAt < now,
    }));
  }

  private async toStudent(tenantId: string, studentId: string, rows: Homework[]): Promise<StudentHomework[]> {
    if (rows.length === 0) return [];
    const [titles, subs] = await Promise.all([
      this.catalog.courseTitles(tenantId, [...new Set(rows.map((h) => h.courseId))]),
      this.prisma.homeworkSubmission.findMany({ where: { tenantId, studentId, homeworkId: { in: rows.map((h) => h.id) } } }),
    ]);
    const now = this.clock.now();
    return rows.map((h) => {
      const sub = subs.find((s) => s.homeworkId === h.id);
      return {
        id: h.id, courseTitle: titles.get(h.courseId) ?? '', title: h.title, description: h.description, dueAt: h.dueAt.toISOString(),
        done: !!sub, submittedAt: sub ? sub.submittedAt.toISOString() : null, overdue: !sub && h.dueAt < now,
      };
    });
  }
}
