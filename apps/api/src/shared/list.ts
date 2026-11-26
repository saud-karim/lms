import { TOTAL_COUNT_HEADER, type ListQuery } from '@hessa/contracts';
import type { Response } from 'express';

/** Applies optional ?page&pageSize to a list and always reports the full size in X-Total-Count. */
export function sendList<T>(res: Response, rows: T[], q: ListQuery): T[] {
  res.setHeader(TOTAL_COUNT_HEADER, String(rows.length));
  if (!q.page && !q.pageSize) return rows;
  const page = q.page ?? 1;
  const size = q.pageSize ?? 25;
  return rows.slice((page - 1) * size, page * size);
}
