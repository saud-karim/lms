import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { AttemptResult, AttemptStart, ExamDetail, ExamResults, ExamSummary, TeacherQuestion, type QuestionRequest, type UpdateExamRequest } from '@hessa/contracts';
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

/* ---------- exam edit/publish + question bank CRUD ---------- */
export const useExamDetail = (id: string | null) =>
  useQuery({ queryKey: ['exams', id, 'detail'], enabled: !!id, queryFn: () => api('getExam', { params: { id: id! }, schema: ExamDetail }) });

function useExamMutation<V>(fn: (v: V) => Promise<unknown>, keys: string[][] = [['exams']]) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k }))) });
}
export const useSaveExamDraft = () =>
  useExamMutation((b: { title: string; courseId: string; opensAt: string; durationMin: number; questionIds: string[] }) => api('createExam', { body: { ...b, publish: false }, schema: ExamSummary }));
export const useUpdateExam = (id: string) => useExamMutation((b: UpdateExamRequest) => api('updateExam', { params: { id }, body: b, schema: ExamSummary }));
export const usePublishExam = () => useExamMutation((id: string) => api('publishExam', { params: { id }, schema: ExamSummary }));
export const useCreateQuestion = () => useExamMutation((b: QuestionRequest) => api('createQuestion', { body: b, schema: TeacherQuestion }), [['questions']]);
export const useUpdateQuestion = () => useExamMutation(({ id, ...b }: QuestionRequest & { id: string }) => api('updateQuestion', { params: { id }, body: b, schema: TeacherQuestion }), [['questions']]);
export const useDeleteQuestion = () => useExamMutation((id: string) => api('deleteQuestion', { params: { id } }), [['questions']]);
