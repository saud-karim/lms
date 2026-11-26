import { Injectable, Logger } from '@nestjs/common';
import type { AuditEntry } from '@hessa/contracts';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UsersService } from '../identity/users/users.service';

export interface AuditEvent {
  tenantId: string | null;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  meta?: Record<string, unknown>;
}

/** Append-only record of sensitive actions. Writing never fails the business action that triggered it. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService, private readonly users: UsersService) {}

  async record(e: AuditEvent): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: e.tenantId, actorId: e.actorId, action: e.action, targetType: e.targetType, targetId: e.targetId,
          meta: (e.meta ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      });
    } catch (err) {
      this.logger.error(`audit write failed for ${e.action}: ${String(err)}`);
    }
  }

  async list(tenantId: string, page: number, pageSize: number): Promise<{ items: AuditEntry[]; total: number; page: number; pageSize: number }> {
    const where = { tenantId };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.auditLog.count({ where }),
    ]);
    const names = await this.users.namesByIds([...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))]);
    return {
      total, page, pageSize,
      items: rows.map((r) => ({
        id: r.id, action: r.action, targetType: r.targetType, targetId: r.targetId, actorId: r.actorId,
        actorName: r.actorId ? names.get(r.actorId) ?? null : null,
        meta: (r.meta as Record<string, unknown> | null) ?? null, createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}
