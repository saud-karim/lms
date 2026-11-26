import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  AttemptResult, AttemptStart, CourseDetail, CourseSummary, ExamSummary, LessonPlayer, LessonProgressState, LiveSession, StudentHomework,
  type LessonProgressRequest,
} from '@hessa/contracts';
import { api } from '@/shared/api';

/* catalog + lesson player */
export const useCourses = () => useQuery({ queryKey: ['courses'], queryFn: () => api('listCourses', { schema: z.array(CourseSummary) }) });
export const useCourse = (id: string) => useQuery({ queryKey: ['courses', id], queryFn: () => api('getCourse', { params: { id }, schema: CourseDetail }) });
export const useLesson = (id: string) => useQuery({ queryKey: ['lessons', id], queryFn: () => api('getLesson', { params: { id }, schema: LessonPlayer }) });
export function useLessonProgress(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: LessonProgressRequest) => api('lessonProgress', { params: { id }, body: b, schema: LessonProgressState }),
    onSuccess: (p) => {
      qc.setQueryData<LessonPlayer>(['lessons', id], (old) => (old ? { ...old, progress: p } : old));
      if (p.completed) { qc.invalidateQueries({ queryKey: ['reports', 'student'] }); qc.invalidateQueries({ queryKey: ['courses'] }); }
    },
  });
}

/* assessment */
export const useExams = () => useQuery({ queryKey: ['exams'], queryFn: () => api('listExams', { schema: z.array(ExamSummary) }) });
export const useStartAttempt = () => useMutation({ mutationFn: (examId: string) => api('startAttempt', { params: { id: examId }, schema: AttemptStart }) });
export function useSubmitAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ attemptId, answers }: { attemptId: string; answers: { questionId: string; choiceIndex: number | null }[] }) =>
      api('submitAttempt', { params: { id: attemptId }, body: { answers }, schema: AttemptResult }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['exams'] }); qc.invalidateQueries({ queryKey: ['reports'] }); },
  });
}
export const useMyHomework = () => useQuery({ queryKey: ['homework', 'mine'], queryFn: () => api('myHomework', { schema: z.array(StudentHomework) }) });
export function useSubmitHomework() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => api('submitHomework', { params: { id }, body: { body }, schema: StudentHomework }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['homework'] }); qc.invalidateQueries({ queryKey: ['reports', 'student'] }); },
  });
}

/* live */
export const useLiveSessions = () => useQuery({ queryKey: ['live'], queryFn: () => api('listLive', { schema: z.array(LiveSession) }) });
export function useLiveAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'startLive' | 'endLive' }) => api(action, { params: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['live'] }),
  });
}
