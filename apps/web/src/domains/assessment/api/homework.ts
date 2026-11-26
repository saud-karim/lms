import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { StudentHomework, TeacherHomework } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useTeacherHomework = () =>
  useQuery({ queryKey: ['homework', 'teacher'], queryFn: () => api('listHomework', { schema: z.array(TeacherHomework) }) });

export function useCreateHomework() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { courseId: string; title: string; description: string; dueAt: string }) => api('createHomework', { body: b, schema: TeacherHomework }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['homework'] }); qc.invalidateQueries({ queryKey: ['reports'] }); },
  });
}

export const useMyHomework = () =>
  useQuery({ queryKey: ['homework', 'mine'], queryFn: () => api('myHomework', { schema: z.array(StudentHomework) }) });

export function useSubmitHomework() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => api('submitHomework', { params: { id }, body: { body }, schema: StudentHomework }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['homework'] }); qc.invalidateQueries({ queryKey: ['reports', 'student'] }); },
  });
}
