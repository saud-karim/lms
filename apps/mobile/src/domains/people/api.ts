import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Group, Page, ScanAttendanceResponse, StudentProfile, StudentRow } from '@hessa/contracts';
import { api } from '@/shared/api';

export const useStudents = (search: string) =>
  useQuery({
    queryKey: ['students', search],
    queryFn: () => api('listStudents', { query: { page: 1, pageSize: 50, search: search || undefined }, schema: Page(StudentRow) }),
    placeholderData: (prev) => prev,
  });
export const useStudent = (id: string) => useQuery({ queryKey: ['students', 'one', id], queryFn: () => api('getStudent', { params: { id }, schema: StudentProfile }) });
export const useGroups = () => useQuery({ queryKey: ['groups'], queryFn: () => api('listGroups', { schema: z.array(Group) }) });

export const useScanAttendance = () =>
  useMutation({ mutationFn: (b: { groupId: string; studentCode: string }) => api('scanAttendance', { body: b, schema: ScanAttendanceResponse }) });
