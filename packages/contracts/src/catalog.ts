import { z } from 'zod';
import { Id, IsoDate, Piastres } from './common';

export const LessonType = z.enum(['VIDEO', 'PDF', 'EXAM', 'LIVE_RECORDING']);
export type LessonType = z.infer<typeof LessonType>;
export const PublishState = z.enum(['DRAFT', 'PUBLISHED']);

export const Lesson = z.object({
  id: Id, chapterId: Id, title: z.string(), type: LessonType, position: z.number().int(),
  durationSec: z.number().int().nullable(), maxViews: z.number().int().nullable(),
  state: PublishState, views: z.number().int(),
});
export type Lesson = z.infer<typeof Lesson>;

export const Chapter = z.object({ id: Id, courseId: Id, title: z.string(), position: z.number().int(), lessons: z.array(Lesson) });
export type Chapter = z.infer<typeof Chapter>;

export const CourseSummary = z.object({
  id: Id, title: z.string(), grade: z.string(), coverSymbol: z.string(), coverColor: z.string(),
  pricePiastres: Piastres, billing: z.enum(['MONTHLY', 'ONE_TIME']), state: PublishState,
  studentsCount: z.number().int(), lessonsCount: z.number().int(), rating: z.number().nullable(),
  monthRevenuePiastres: Piastres, updatedAt: IsoDate,
  /** Archived courses are hidden from the store and students' lists. */
  archived: z.boolean().optional(),
});
export type CourseSummary = z.infer<typeof CourseSummary>;

export const CourseDetail = CourseSummary.extend({ description: z.string(), chapters: z.array(Chapter) });
export type CourseDetail = z.infer<typeof CourseDetail>;

export const CreateCourseRequest = z.object({
  title: z.string().min(3), grade: z.string(), description: z.string().default(''),
  pricePiastres: Piastres.min(0), billing: z.enum(['MONTHLY', 'ONE_TIME']),
  coverSymbol: z.string().max(8).default('C'), coverColor: z.string().default('#2238C9'),
});
export type CreateCourseRequest = z.infer<typeof CreateCourseRequest>;
export const UpdateCourseRequest = CreateCourseRequest.partial();

export const CreateChapterRequest = z.object({ title: z.string().min(2) });
export const CreateLessonRequest = z.object({
  title: z.string().min(2), type: LessonType, durationSec: z.number().int().nullable().default(null),
  maxViews: z.number().int().min(1).nullable().default(3),
});
export type CreateLessonRequest = z.infer<typeof CreateLessonRequest>;

export const UpdateChapterRequest = z.object({ title: z.string().trim().min(2) });
export type UpdateChapterRequest = z.infer<typeof UpdateChapterRequest>;
export const UpdateLessonRequest = z.object({
  title: z.string().trim().min(2), durationSec: z.number().int().min(0).nullable(), maxViews: z.number().int().min(1).nullable(),
  state: PublishState,
}).partial();
export type UpdateLessonRequest = z.infer<typeof UpdateLessonRequest>;
/** The full ordered list of sibling ids (chapters of a course, or lessons of a chapter). */
export const ReorderRequest = z.object({ ids: z.array(Id).min(1) });
export type ReorderRequest = z.infer<typeof ReorderRequest>;
