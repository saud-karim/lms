export interface PageResult<T> { items: T[]; total: number; page: number; pageSize: number }

export function paginate<T>(rows: T[], page: number, pageSize: number): PageResult<T> {
  const start = (page - 1) * pageSize;
  return { items: rows.slice(start, start + pageSize), total: rows.length, page, pageSize };
}

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
export const round1 = (n: number): number => Math.round(n * 10) / 10;
export const unique = <T>(xs: T[]): T[] => [...new Set(xs)];
