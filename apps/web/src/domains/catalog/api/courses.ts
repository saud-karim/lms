import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Chapter, CourseDetail, CourseSummary, Lesson, LessonPlayer, LessonProgressState, type CreateCourseRequest, type CreateLessonRequest,
} from '@hessa/contracts';
import { api } from '@/app/api/client';

export const courseKeys = { all: ['courses'] as const, one: (id: string) => ['courses', id] as const };

export const useCourses = () => useQuery({ queryKey: courseKeys.all, queryFn: () => api('listCourses', { schema: z.array(CourseSummary) }) });
export const useCourse = (id: string) => useQuery({ queryKey: courseKeys.one(id), queryFn: () => api('getCourse', { params: { id }, schema: CourseDetail }) });

export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: CreateCourseRequest) => api('createCourse', { body: b, schema: CourseDetail }),
    onSuccess: () => qc.invalidateQueries({ queryKey: courseKeys.all }),
  });
}
export function useUpdateCourse(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: Partial<CreateCourseRequest>) => api('updateCourse', { params: { id }, body: b }),
    onSuccess: () => qc.invalidateQueries({ queryKey: courseKeys.all }),
  });
}
export function usePublishCourse(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('publishCourse', { params: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: courseKeys.all }),
  });
}
export function useCreateChapter(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => api('createChapter', { params: { id: courseId }, body: { title }, schema: Chapter }),
    onSuccess: () => qc.invalidateQueries({ queryKey: courseKeys.one(courseId) }),
  });
}
export function useCreateLesson(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ chapterId, ...b }: CreateLessonRequest & { chapterId: string }) => api('createLesson', { params: { id: chapterId }, body: b, schema: Lesson }),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: courseKeys.one(courseId) }), qc.invalidateQueries({ queryKey: courseKeys.all })]),
  });
}

export const useLessonPlayer = (lessonId: string | null) =>
  useQuery({ queryKey: ['lesson', lessonId], enabled: !!lessonId, queryFn: () => api('getLesson', { params: { id: lessonId! }, schema: LessonPlayer }) });

export function useLessonProgress(lessonId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { positionSec: number; completed?: boolean; newView?: boolean }) =>
      api('lessonProgress', { params: { id: lessonId }, body: { completed: false, newView: false, ...b }, schema: LessonProgressState }),
    onSuccess: (p) => {
      qc.setQueryData<LessonPlayer>(['lesson', lessonId], (d) => d && {
        ...d, progress: p, siblings: d.siblings.map((s) => (s.id === lessonId ? { ...s, completed: p.completed } : s)),
      });
      qc.invalidateQueries({ queryKey: ['reports', 'student'] });
    },
  });
}
