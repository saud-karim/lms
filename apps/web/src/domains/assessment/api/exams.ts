import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { AttemptResult, AttemptStart, ExamResults, ExamSummary, TeacherQuestion } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useExams = () => useQuery({ queryKey: ['exams'], queryFn: () => api('listExams', { schema: z.array(ExamSummary) }) });
export const useQuestionBank = () => useQuery({ queryKey: ['questions'], queryFn: () => api('questionBank', { schema: z.array(TeacherQuestion) }), staleTime: 300_000 });
export const useExamResults = (id: string) => useQuery({ queryKey: ['exams', id, 'results'], queryFn: () => api('examResults', { params: { id }, schema: ExamResults }) });

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { title: string; courseId: string; opensAt: string; durationMin: number; questionIds: string[] }) => api('createExam', { body: b, schema: ExamSummary }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exams'] }),
  });
}
export const useStartAttempt = () => useMutation({ mutationFn: (examId: string) => api('startAttempt', { params: { id: examId }, schema: AttemptStart }) });
export const useSubmitAttempt = () =>
  useMutation({
    mutationFn: ({ attemptId, answers }: { attemptId: string; answers: { questionId: string; choiceIndex: number | null }[] }) =>
      api('submitAttempt', { params: { id: attemptId }, body: { answers }, schema: AttemptResult }),
  });
