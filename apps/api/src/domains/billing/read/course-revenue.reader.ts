import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { startOfCairoMonth } from '../../../shared/time';

/**
 * Billing-owned read port over Payment, published as its own small module so catalog can show
 * per-course revenue without depending on (and cycling with) the full BillingModule.
 */
@Injectable()
export class CourseRevenueReader {
  constructor(private readonly prisma: PrismaService) {}

  async monthRevenueByCourse(tenantId: string, courseIds: string[], now: Date): Promise<Map<string, number>> {
    if (courseIds.length === 0) return new Map();
    const rows = await this.prisma.payment.findMany({
      where: { tenantId, courseId: { in: courseIds }, status: 'PAID', paidAt: { gte: startOfCairoMonth(now) } },
    });
    const out = new Map<string, number>();
    for (const p of rows) if (p.courseId) out.set(p.courseId, (out.get(p.courseId) ?? 0) + p.amountPiastres);
    return out;
  }
}
