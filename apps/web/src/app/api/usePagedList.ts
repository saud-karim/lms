import { keepPreviousData, useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { z } from 'zod';
import { apiList, type RouteKey } from './client';

/**
 * Infinite "load more" over a contract list route that accepts ?page&pageSize (ListQuery).
 * `items` is the concatenation of loaded pages; `total` comes from X-Total-Count.
 */
export function usePagedList<S extends z.ZodArray<z.ZodTypeAny>>(key: QueryKey, route: RouteKey, schema: S, pageSize = 20) {
  const q = useInfiniteQuery({
    queryKey: [...key, 'paged', pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => apiList(route, { query: { page: pageParam, pageSize }, schema }),
    getNextPageParam: (last, all) => (all.length * pageSize < last.total ? all.length + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const items = (q.data?.pages.flatMap((p) => p.items as z.infer<S>[number][]) ?? []) as z.infer<S>[number][];
  const total = q.data?.pages.at(-1)?.total ?? 0;
  return { ...q, items, total };
}
