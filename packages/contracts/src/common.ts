import { z } from 'zod';

/** Money is always integer piastres (1 جنيه = 100). */
export const Piastres = z.number().int();
export type Piastres = z.infer<typeof Piastres>;

export const Id = z.string().min(1);
export const IsoDate = z.string(); // ISO-8601 UTC

export const Role = z.enum(['OWNER', 'ASSISTANT', 'STUDENT', 'PARENT']);
export type Role = z.infer<typeof Role>;

export const Page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int(), page: z.number().int(), pageSize: z.number().int() });

export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/** Error body returned by the API for every non-2xx response. */
export const ApiError = z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() });
export type ApiError = z.infer<typeof ApiError>;
