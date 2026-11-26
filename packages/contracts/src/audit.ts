import { z } from 'zod';
import { Id, IsoDate } from './common';

/** Optional list pagination. Without page/pageSize the full list is returned; the total is always in X-Total-Count. */
export const ListQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
export type ListQuery = z.infer<typeof ListQuery>;
export const TOTAL_COUNT_HEADER = 'X-Total-Count';

/** audit (cross-cutting): who did what to which record. */
export const AuditEntry = z.object({
  id: Id, action: z.string(), targetType: z.string(), targetId: z.string(),
  actorId: Id.nullable(), actorName: z.string().nullable(), meta: z.record(z.unknown()).nullable(), createdAt: IsoDate,
});
export type AuditEntry = z.infer<typeof AuditEntry>;
