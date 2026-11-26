import { keepPreviousData, useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Center, Group, Page, StudentProfile, StudentRow, type CreateStudentRequest, type StudentStatus } from '@hessa/contracts';
import { api } from '@/app/api/client';

const StudentPage = Page(StudentRow);
export type StudentFilter = { search: string; centerId: string; status: StudentStatus | 'ALL' };
const toQuery = (f: StudentFilter, page: number, pageSize = 25) => ({
  page, pageSize, search: f.search.trim() || undefined, centerId: f.centerId || undefined, status: f.status === 'ALL' ? undefined : f.status,
});

export function useStudents(f: StudentFilter) {
  return useInfiniteQuery({
    queryKey: ['students', f],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api('listStudents', { query: toQuery(f, pageParam), schema: StudentPage }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

/** Chip counts: one tiny page per option (total only), combined with the other active filters. */
export function useStudentCounts(f: StudentFilter, statuses: (StudentStatus | 'ALL')[], centerIds: string[]) {
  const qs = [
    ...statuses.map((s) => ({ ...f, status: s })),
    ...centerIds.map((c) => ({ ...f, centerId: c })),
  ];
  const res = useQueries({
    queries: qs.map((q) => ({
      queryKey: ['students', 'count', q],
      queryFn: () => api('listStudents', { query: toQuery(q, 1, 1), schema: StudentPage }).then((p) => p.total),
      placeholderData: keepPreviousData,
      staleTime: 30_000,
    })),
  });
  const totals = res.map((r) => r.data as number | undefined);
  return { byStatus: totals.slice(0, statuses.length), byCenter: totals.slice(statuses.length) };
}

export const useStudent = (id: string | null) =>
  useQuery({ queryKey: ['students', 'one', id], enabled: !!id, queryFn: () => api('getStudent', { params: { id: id! }, schema: StudentProfile }) });

export function useCreateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: CreateStudentRequest) => api('createStudent', { body: b, schema: StudentRow }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['students'] }),
  });
}

export const useCenters = () => useQuery({ queryKey: ['centers'], queryFn: () => api('listCenters', { schema: z.array(Center) }), staleTime: 300_000 });
export const useGroups = () => useQuery({ queryKey: ['groups'], queryFn: () => api('listGroups', { schema: z.array(Group) }), staleTime: 300_000 });
