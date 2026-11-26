import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Chapter, CourseDetail, CourseSummary, Lesson, LessonPlayer, LessonProgressState, type CreateCourseRequest, type CreateLessonRequest, type UpdateLessonRequest,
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

/* ---------- course archive/delete, chapter & lesson edit/delete/reorder ---------- */
function useCourseMutation<V>(courseId: string, fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: courseKeys.one(courseId) }), qc.invalidateQueries({ queryKey: courseKeys.all, exact: true })]),
  });
}
export const useArchiveCourse = (id: string) =>
  useCourseMutation(id, (archived: boolean) => api(archived ? 'archiveCourse' : 'unarchiveCourse', { params: { id }, schema: CourseDetail }));
export function useDeleteCourse(id: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api('deleteCourse', { params: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: courseKeys.all }) });
}
export const useUpdateChapter = (courseId: string) =>
  useCourseMutation(courseId, ({ id, title }: { id: string; title: string }) => api('updateChapter', { params: { id }, body: { title }, schema: Chapter }));
export const useDeleteChapter = (courseId: string) => useCourseMutation(courseId, (id: string) => api('deleteChapter', { params: { id } }));
export const useReorderChapters = (courseId: string) =>
  useCourseMutation(courseId, (ids: string[]) => api('reorderChapters', { params: { id: courseId }, body: { ids }, schema: z.array(Chapter) }));
export const useUpdateLesson = (courseId: string) =>
  useCourseMutation(courseId, ({ id, ...b }: UpdateLessonRequest & { id: string }) => api('updateLesson', { params: { id }, body: b, schema: Lesson }));
export const useDeleteLesson = (courseId: string) => useCourseMutation(courseId, (id: string) => api('deleteLesson', { params: { id } }));
export const useReorderLessons = (courseId: string) =>
  useCourseMutation(courseId, ({ chapterId, ids }: { chapterId: string; ids: string[] }) => api('reorderLessons', { params: { id: chapterId }, body: { ids }, schema: z.array(Lesson) }));

/** Moves the item at index i by delta inside a copy of ids (no-op at the edges). */
export function moved(ids: string[], i: number, delta: number): string[] | null {
  const j = i + delta;
  if (j < 0 || j >= ids.length) return null;
  const out = [...ids];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
