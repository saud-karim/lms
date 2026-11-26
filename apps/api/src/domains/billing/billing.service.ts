import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  BillingSummary, CodeBatch, CreateCodeBatchRequest, Payment, PaymentMethod, PaymentsQuery, PurchaseResult, RecordPaymentRequest, Store, Wallet,
} from '@hessa/contracts';
import { Prisma, type Payment as PaymentRow } from '@prisma/client';
import type { z } from 'zod';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PageResult, sum } from '../../shared/page';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { cairoMonthKey, cairoParts, cairoWallToUtc, DAY_MS, startOfCairoMonth } from '../../shared/time';
import { AttendanceService } from '../attendance/attendance.service';
import { CatalogService } from '../catalog/catalog.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { UsersService } from '../identity/users/users.service';
import { TenancyService } from '../tenancy/tenancy.service';

/** Platform fee withheld from payouts (v1 assumption). */
const PLATFORM_FEE = 0.05;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateAccessCode(length = 10): string {
  return Array.from(randomBytes(length), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export interface DueRef { id: string; studentId: string; label: string; amountPiastres: number; dueAt: Date }

/** Owns Payment, WalletTransaction, CodeBatch/AccessCode and Due. Money is integer piastres. */
@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly catalog: CatalogService,
    private readonly attendance: AttendanceService,
    private readonly enrollment: EnrollmentService,
    private readonly clock: Clock,
  ) {}

  // ── payments ──

  async listPayments(tenantId: string, query: z.infer<typeof PaymentsQuery>): Promise<PageResult<Payment>> {
    const where = {
      tenantId,
      ...(query.method ? { method: query.method } : {}),
      ...(query.status ? { status: query.status as PaymentRow['status'] } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({ where, orderBy: { paidAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    ]);
    return { items: await this.toPayments(tenantId, rows), total, page: query.page, pageSize: query.pageSize };
  }

  async paymentsForStudent(tenantId: string, studentId: string): Promise<PaymentRow[]> {
    return this.prisma.payment.findMany({ where: { tenantId, studentId }, orderBy: { paidAt: 'desc' } });
  }

  /** Records a teacher-collected payment; with a course it also enrolls the student (PURCHASE). */
  async recordPayment(tenantId: string, dto: z.infer<typeof RecordPaymentRequest>): Promise<Payment> {
    if (!(await this.tenancy.isStudent(tenantId, dto.studentId))) throw Errors.notFound('الطالب');
    if (dto.courseId) await this.catalog.requireCourse(tenantId, dto.courseId);
    const placement = (await this.attendance.placements(tenantId)).get(dto.studentId);
    const row = await this.prisma.payment.create({
      data: {
        tenantId, studentId: dto.studentId, courseId: dto.courseId ?? null, centerId: placement?.centerId ?? null,
        amountPiastres: dto.amountPiastres, method: dto.method, status: 'PAID', paidAt: this.clock.now(),
      },
    });
    if (dto.courseId) await this.enrollment.enroll(tenantId, dto.courseId, dto.studentId, 'PURCHASE');
    return (await this.toPayments(tenantId, [row]))[0];
  }

  async summary(tenantId: string): Promise<BillingSummary> {
    const now = this.clock.now();
    const monthStart = startOfCairoMonth(now);
    const lastMonthStart = startOfCairoMonth(now, 1);
    const sixMonthsStart = startOfCairoMonth(now, 5);
    const [payments, unpaidDues, tenant] = await Promise.all([
      this.prisma.payment.findMany({ where: { tenantId, paidAt: { gte: sixMonthsStart } } }),
      this.prisma.due.findMany({ where: { tenantId, paidAt: null } }),
      this.tenancy.getTenant(tenantId),
    ]);
    const paid = payments.filter((p) => p.status === 'PAID');
    const paidThisMonth = paid.filter((p) => p.paidAt >= monthStart);
    const pendingThisMonth = payments.filter((p) => p.status === 'PENDING' && p.paidAt >= monthStart);
    const collected = sum(paidThisMonth.map((p) => p.amountPiastres));
    const pending = sum(pendingThisMonth.map((p) => p.amountPiastres)) + sum(unpaidDues.map((d) => d.amountPiastres));
    const lastMonth = sum(paid.filter((p) => p.paidAt >= lastMonthStart && p.paidAt < monthStart).map((p) => p.amountPiastres));

    const byCenterId = new Map<string | null, number>();
    for (const p of paidThisMonth) byCenterId.set(p.centerId, (byCenterId.get(p.centerId) ?? 0) + p.amountPiastres);
    const centerNames = await this.attendance.centerNames(tenantId, [...byCenterId.keys()].filter((k): k is string => !!k));
    const byCenter = [...byCenterId.entries()]
      .map(([id, amountPiastres]) => ({ name: id ? centerNames.get(id) ?? 'سنتر' : 'بدون سنتر', amountPiastres }))
      .sort((a, b) => b.amountPiastres - a.amountPiastres);

    const byMethod = PaymentMethod.options
      .map((method) => ({ method, amountPiastres: sum(paidThisMonth.filter((p) => p.method === method).map((p) => p.amountPiastres)) }))
      .filter((m) => m.amountPiastres > 0);

    const monthly = [5, 4, 3, 2, 1, 0].map((back) => {
      const start = startOfCairoMonth(now, back);
      const end = back === 0 ? new Date(8.64e15) : startOfCairoMonth(now, back - 1);
      return { month: cairoMonthKey(start), amountPiastres: sum(paid.filter((p) => p.paidAt >= start && p.paidAt < end).map((p) => p.amountPiastres)) };
    });

    return {
      monthRevenuePiastres: collected,
      collectedPiastres: collected,
      pendingPiastres: pending,
      lastMonthRevenuePiastres: lastMonth,
      byCenter, byMethod, monthly,
      nextPayout: { amountPiastres: Math.round(collected * (1 - PLATFORM_FEE)), date: nextPayoutDate(now).toISOString(), bankLast4: tenant.payoutBankLast4 },
    };
  }

  // ── access codes ──

  async listCodeBatches(tenantId: string): Promise<z.infer<typeof CodeBatch>[]> {
    const batches = await this.prisma.codeBatch.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' } });
    if (batches.length === 0) return [];
    const [used, titles] = await Promise.all([
      this.prisma.accessCode.findMany({ where: { tenantId, batchId: { in: batches.map((b) => b.id) }, usedAt: { not: null } } }),
      this.catalog.courseTitles(tenantId, batches.map((b) => b.courseId)),
    ]);
    return batches.map((b) => ({
      id: b.id, courseTitle: titles.get(b.courseId) ?? '', valuePiastres: b.valuePiastres, count: b.count,
      used: used.filter((c) => c.batchId === b.id).length, createdAt: b.createdAt.toISOString(),
    }));
  }

  async createCodeBatch(tenantId: string, dto: z.infer<typeof CreateCodeBatchRequest>): Promise<z.infer<typeof CodeBatch>> {
    const course = await this.catalog.requireCourse(tenantId, dto.courseId);
    const codes = new Set<string>();
    while (codes.size < dto.count) codes.add(generateAccessCode());
    const batch = await this.prisma.$transaction(async (tx) => {
      const b = await tx.codeBatch.create({ data: { tenantId, courseId: dto.courseId, valuePiastres: dto.valuePiastres, count: dto.count, createdAt: this.clock.now() } });
      await tx.accessCode.createMany({ data: [...codes].map((code) => ({ tenantId, batchId: b.id, code })) });
      return b;
    });
    return { id: batch.id, courseTitle: course.title, valuePiastres: batch.valuePiastres, count: batch.count, used: 0, createdAt: batch.createdAt.toISOString() };
  }

  // ── wallet ──

  async wallet(tenantId: string, studentId: string): Promise<z.infer<typeof Wallet>> {
    const txns = await this.prisma.walletTransaction.findMany({ where: { tenantId, studentId }, orderBy: { at: 'desc' } });
    return {
      balancePiastres: sum(txns.map((t) => t.amountPiastres)),
      transactions: txns.map((t) => ({ id: t.id, label: t.label, amountPiastres: t.amountPiastres, at: t.at.toISOString() })),
    };
  }

  async walletBalance(tenantId: string, studentId: string): Promise<number> {
    return (await this.wallet(tenantId, studentId)).balancePiastres;
  }

  /** Single-use: the code is claimed atomically (usedAt IS NULL guard), then its value is credited. */
  async redeemCode(tenantId: string, studentId: string, rawCode: string): Promise<z.infer<typeof Wallet>> {
    const code = rawCode.trim().toUpperCase().replace(/[\s-]/g, '');
    const now = this.clock.now();
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.accessCode.updateMany({ where: { tenantId, code, usedAt: null }, data: { usedAt: now, usedById: studentId } });
      const row = await tx.accessCode.findFirst({ where: { tenantId, code } });
      if (!row) throw Errors.notFound('الكود');
      if (claimed.count === 0) throw Errors.conflict('CODE_ALREADY_USED', 'الكود ده اتستخدم قبل كده');
      const batch = await tx.codeBatch.findFirst({ where: { id: row.batchId, tenantId } });
      if (!batch) throw Errors.notFound('الكود');
      await tx.walletTransaction.create({
        data: { tenantId, studentId, label: `شحن بكود ${code.slice(0, 4)}••••`, amountPiastres: batch.valuePiastres, accessCodeId: row.id, at: now },
      });
    });
    return this.wallet(tenantId, studentId);
  }

  // ── store (student buys a course with wallet balance) ──

  async store(tenantId: string, studentId: string): Promise<Store> {
    const owned = await this.enrollment.courseIdsForStudent(tenantId, studentId);
    const [courses, balancePiastres] = await Promise.all([
      this.catalog.publishedCoursesExcept(tenantId, owned),
      this.walletBalance(tenantId, studentId),
    ]);
    return { balancePiastres, courses };
  }

  /**
   * Debits the wallet and enrolls (source PURCHASE) in one serializable transaction, with a WALLET payment for revenue.
   * Idempotent per (student, course): buying an owned course charges nothing. Rejects an insufficient balance.
   */
  async buyCourse(tenantId: string, studentId: string, courseId: string): Promise<PurchaseResult> {
    const course = await this.catalog.requirePublishedCourse(tenantId, courseId);
    const owned = async (): Promise<PurchaseResult> => ({ courseId, alreadyOwned: true, chargedPiastres: 0, balancePiastres: await this.walletBalance(tenantId, studentId) });
    if (await this.enrollment.isEnrolled(tenantId, courseId, studentId)) return owned();
    const now = this.clock.now();
    const price = course.pricePiastres;
    const placement = price > 0 ? (await this.attendance.placements(tenantId)).get(studentId) : undefined;
    let created: boolean;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const txns = await tx.walletTransaction.findMany({ where: { tenantId, studentId } });
        const balance = sum(txns.map((t) => t.amountPiastres));
        if (balance < price) throw Errors.conflict('INSUFFICIENT_BALANCE', 'رصيد المحفظة مش كفاية، اشحني الأول');
        if (!(await this.enrollment.enrollIfNew(tenantId, courseId, studentId, 'PURCHASE', tx))) return false;
        if (price > 0) {
          await tx.walletTransaction.create({ data: { tenantId, studentId, label: `اشتراك ${course.title}`, amountPiastres: -price, at: now } });
          await tx.payment.create({
            data: { tenantId, studentId, courseId, centerId: placement?.centerId ?? null, amountPiastres: price, method: 'WALLET', status: 'PAID', paidAt: now },
          });
        }
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      // A concurrent duplicate purchase hits the (courseId, studentId) unique index; a write conflict means retry.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return owned();
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') throw Errors.conflict('PURCHASE_CONFLICT', 'حصلت عملية تانية في نفس الوقت، جرّب تاني');
      throw e;
    }
    if (!created) return owned();
    return { courseId, alreadyOwned: false, chargedPiastres: price, balancePiastres: await this.walletBalance(tenantId, studentId) };
  }

  // ── dues ──

  async unpaidDues(tenantId: string, studentIds: string[]): Promise<DueRef[]> {
    if (studentIds.length === 0) return [];
    const rows = await this.prisma.due.findMany({ where: { tenantId, studentId: { in: studentIds }, paidAt: null }, orderBy: { dueAt: 'asc' } });
    return rows.map((d) => ({ id: d.id, studentId: d.studentId, label: d.label, amountPiastres: d.amountPiastres, dueAt: d.dueAt }));
  }

  async studentsWithOverdueDues(tenantId: string): Promise<Set<string>> {
    const rows = await this.prisma.due.findMany({ where: { tenantId, paidAt: null, dueAt: { lt: this.clock.now() } } });
    return new Set(rows.map((d) => d.studentId));
  }

  /**
   * Parent pays one of their child's dues from the child's wallet. Only WALLET is accepted here: online methods
   * settle through POST /dues/:id/checkout + the signed webhook, and CASH is recorded by the teacher (POST /payments).
   * The balance is re-read inside a serializable transaction (as in buyCourse) so concurrent payments cannot overspend.
   */
  async payDue(tenantId: string, parentId: string, dueId: string, method: string): Promise<Payment> {
    if (method !== 'WALLET') throw Errors.invalid('METHOD_NOT_ALLOWED', 'الدفع من هنا بالمحفظة بس — للدفع أونلاين استخدم صفحة الدفع');
    const now = this.clock.now();
    const due = await this.prisma.due.findFirst({ where: { id: dueId, tenantId } });
    if (!due || !(await this.tenancy.isParentOf(tenantId, parentId, due.studentId))) throw Errors.notFound('المستحق');
    if (due.paidAt) throw Errors.conflict('DUE_ALREADY_PAID', 'تم دفع هذا المستحق بالفعل');
    const placement = (await this.attendance.placements(tenantId)).get(due.studentId);
    let payment: PaymentRow;
    try {
      payment = await this.prisma.$transaction(async (tx) => {
        const txns = await tx.walletTransaction.findMany({ where: { tenantId, studentId: due.studentId } });
        if (sum(txns.map((t) => t.amountPiastres)) < due.amountPiastres) throw Errors.conflict('INSUFFICIENT_BALANCE', 'رصيد المحفظة غير كافٍ');
        const p = await tx.payment.create({
          data: { tenantId, studentId: due.studentId, courseId: null, centerId: placement?.centerId ?? null, amountPiastres: due.amountPiastres, method: 'WALLET', status: 'PAID', paidAt: now },
        });
        const claimed = await tx.due.updateMany({ where: { id: due.id, tenantId, paidAt: null }, data: { paidAt: now, paymentId: p.id } });
        if (claimed.count === 0) throw Errors.conflict('DUE_ALREADY_PAID', 'تم دفع هذا المستحق بالفعل');
        await tx.walletTransaction.create({ data: { tenantId, studentId: due.studentId, label: `دفع: ${due.label}`, amountPiastres: -due.amountPiastres, at: now } });
        return p;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') throw Errors.conflict('PAYMENT_CONFLICT', 'حصلت عملية تانية في نفس الوقت، جرّب تاني');
      throw e;
    }
    return (await this.toPayments(tenantId, [payment]))[0];
  }

  private async toPayments(tenantId: string, rows: PaymentRow[]): Promise<Payment[]> {
    const [names, titles, centers] = await Promise.all([
      this.users.namesByIds([...new Set(rows.map((r) => r.studentId))]),
      this.catalog.courseTitles(tenantId, [...new Set(rows.map((r) => r.courseId).filter((x): x is string => !!x))]),
      this.attendance.centerNames(tenantId, [...new Set(rows.map((r) => r.centerId).filter((x): x is string => !!x))]),
    ]);
    return rows.map((r) => ({
      id: r.id, studentId: r.studentId, studentName: names.get(r.studentId) ?? '',
      courseTitle: r.courseId ? titles.get(r.courseId) ?? null : null, centerName: r.centerId ? centers.get(r.centerId) ?? null : null,
      amountPiastres: r.amountPiastres, method: r.method, status: r.status, paidAt: r.paidAt.toISOString(),
    }));
  }
}

/** Payouts settle on the next Sunday, 10:00 Cairo. */
export function nextPayoutDate(now: Date): Date {
  const p = cairoParts(now);
  const daysAhead = ((7 - p.weekday) % 7) || 7;
  const target = new Date(now.getTime() + daysAhead * DAY_MS);
  const t = cairoParts(target);
  return cairoWallToUtc(t.year, t.month, t.day, 10, 0);
}
