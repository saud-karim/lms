import { Clock } from '../src/shared/clock';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { AssessmentService } from '../src/domains/assessment/assessment.service';
import { AttendanceService } from '../src/domains/attendance/attendance.service';
import { BillingService } from '../src/domains/billing/billing.service';
import { CourseRevenueReader } from '../src/domains/billing/read/course-revenue.reader';
import { CatalogService } from '../src/domains/catalog/catalog.service';
import { CommunicationService } from '../src/domains/communication/communication.service';
import { HomeworkService } from '../src/domains/assessment/homework/homework.service';
import { EnrollmentService } from '../src/domains/enrollment/enrollment.service';
import { UsersService } from '../src/domains/identity/users/users.service';
import { LiveService } from '../src/domains/live/live.service';
import { TenancyService } from '../src/domains/tenancy/tenancy.service';
import { createFakePrisma, FakePrisma } from './fake-prisma';

export class TestClock extends Clock {
  constructor(public current = new Date('2026-11-26T10:00:00Z')) { super(); }
  now(): Date { return new Date(this.current); }
  advance(ms: number): void { this.current = new Date(this.current.getTime() + ms); }
}

/** Wires the real domain services over the in-memory fake (same graph as the Nest modules). */
export function buildServices() {
  const db: FakePrisma = createFakePrisma();
  const prisma = db as unknown as PrismaService;
  const clock = new TestClock();
  const users = new UsersService(prisma);
  const tenancy = new TenancyService(prisma, users);
  const attendance = new AttendanceService(prisma, tenancy, users, clock);
  const enrollment = new EnrollmentService(prisma);
  const revenue = new CourseRevenueReader(prisma);
  const catalog = new CatalogService(prisma, enrollment, revenue, clock);
  const assessment = new AssessmentService(prisma, catalog, enrollment, users, clock);
  const billing = new BillingService(prisma, users, tenancy, catalog, attendance, enrollment, clock);
  const communication = new CommunicationService(prisma, tenancy, users, clock);
  const live = new LiveService(prisma, catalog, enrollment, tenancy, clock, communication);
  const homework = new HomeworkService(prisma, catalog, enrollment, communication, clock);
  return { db, clock, users, tenancy, attendance, enrollment, catalog, assessment, live, billing, communication, homework };
}

/** Two tenants, each with a teacher, a student and a published course with one chapter. */
export async function seedTwoTenants(db: FakePrisma) {
  const out: Record<'A' | 'B', { tenantId: string; teacherId: string; studentId: string; courseId: string; chapterId: string }> = {} as never;
  for (const key of ['A', 'B'] as const) {
    const tenant = await db.tenant.create({ data: { name: `Tenant ${key}`, slug: `t-${key}`, brandColor: '#000', payoutBankLast4: '1234' } });
    const tenantId = tenant.id as string;
    const teacher = await db.user.create({ data: { name: `Teacher ${key}`, phone: `0100000010${key === 'A' ? 1 : 2}`, passwordHash: 'x' } });
    const student = await db.user.create({ data: { name: `Student ${key}`, phone: `0100000020${key === 'A' ? 1 : 2}`, passwordHash: 'x' } });
    await db.membership.create({ data: { tenantId, userId: teacher.id, role: 'OWNER' } });
    await db.membership.create({ data: { tenantId, userId: student.id, role: 'STUDENT', studentCode: 'H-1001', grade: '3 ث' } });
    const course = await db.course.create({
      data: { tenantId, title: `Course ${key}`, grade: '3 ث', description: '', pricePiastres: 25000, billing: 'MONTHLY', state: 'PUBLISHED', coverSymbol: 'C', coverColor: '#000', rating: null },
    });
    const chapter = await db.chapter.create({ data: { tenantId, courseId: course.id, title: 'Chapter 1', position: 1 } });
    await db.enrollment.create({ data: { tenantId, courseId: course.id, studentId: student.id, source: 'MANUAL' } });
    out[key] = { tenantId, teacherId: teacher.id as string, studentId: student.id as string, courseId: course.id as string, chapterId: chapter.id as string };
  }
  return out;
}
