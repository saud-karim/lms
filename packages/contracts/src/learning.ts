import { z } from 'zod';
import { Id, IsoDate } from './common';

/** live domain */
export const LiveSession = z.object({
  id: Id, title: z.string(), courseId: Id.nullable(), startsAt: IsoDate, durationMin: z.number().int(),
  meetUrl: z.string(), audience: z.string(), invitedCount: z.number().int(),
  status: z.enum(['SCHEDULED', 'LIVE', 'ENDED']), recordAutomatically: z.boolean(),
});
export type LiveSession = z.infer<typeof LiveSession>;
export const ScheduleLiveRequest = z.object({
  title: z.string().min(3), courseId: Id.nullable(), startsAt: IsoDate, durationMin: z.number().int().min(15),
  audience: z.string(), recordAutomatically: z.boolean().default(true),
});
export const Recording = z.object({
  id: Id, liveSessionId: Id, title: z.string(), durationSec: z.number().int(), status: z.enum(['PROCESSING', 'READY']),
  progress: z.number().int(), attachedLessonId: Id.nullable(), createdAt: IsoDate,
});
export type Recording = z.infer<typeof Recording>;
export const AttachRecordingRequest = z.object({ chapterId: Id, title: z.string().min(2) });

/** assessment domain */
export const Difficulty = z.enum(['EASY', 'MEDIUM', 'HARD']);
export const Question = z.object({
  id: Id, text: z.string(), choices: z.array(z.string()).min(2), difficulty: Difficulty, chapterTitle: z.string().nullable(),
});
export type Question = z.infer<typeof Question>;
/** correctIndex is only ever returned to teachers. */
export const TeacherQuestion = Question.extend({ correctIndex: z.number().int() });

export const ExamSummary = z.object({
  id: Id, title: z.string(), courseTitle: z.string(), opensAt: IsoDate, durationMin: z.number().int(),
  questionsCount: z.number().int(), status: z.enum(['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED']),
  submissions: z.number().int(), avgScore: z.number().nullable(),
});
export type ExamSummary = z.infer<typeof ExamSummary>;
export const CreateExamRequest = z.object({
  title: z.string().min(3), courseId: Id, opensAt: IsoDate, durationMin: z.number().int().min(5), questionIds: z.array(Id).min(1),
});
export const ExamResults = z.object({
  exam: ExamSummary, distribution: z.array(z.object({ bucket: z.string(), count: z.number().int() })),
  top: z.array(z.object({ studentName: z.string(), score: z.number() })),
  hardest: z.array(z.object({ questionText: z.string(), correctRate: z.number() })),
});
export const AttemptStart = z.object({ attemptId: Id, endsAt: IsoDate, questions: z.array(Question) });
export const SubmitAttemptRequest = z.object({ answers: z.array(z.object({ questionId: Id, choiceIndex: z.number().int().nullable() })) });
export const AttemptResult = z.object({
  score: z.number(), max: z.number(),
  review: z.array(z.object({ questionId: Id, text: z.string(), choices: z.array(z.string()), chosen: z.number().int().nullable(), correct: z.number().int() })),
});
export type AttemptResult = z.infer<typeof AttemptResult>;

/** homework (assessment domain) */
export const CreateHomeworkRequest = z.object({
  courseId: Id, title: z.string().trim().min(3), description: z.string().default(''), dueAt: IsoDate,
});
export type CreateHomeworkRequest = z.infer<typeof CreateHomeworkRequest>;
export const TeacherHomework = z.object({
  id: Id, courseId: Id, courseTitle: z.string(), title: z.string(), description: z.string(), dueAt: IsoDate,
  submissions: z.number().int(), assigned: z.number().int(), late: z.boolean(),
});
export type TeacherHomework = z.infer<typeof TeacherHomework>;
export const StudentHomework = z.object({
  id: Id, courseTitle: z.string(), title: z.string(), description: z.string(), dueAt: IsoDate,
  done: z.boolean(), submittedAt: IsoDate.nullable(), overdue: z.boolean(),
});
export type StudentHomework = z.infer<typeof StudentHomework>;
export const SubmitHomeworkRequest = z.object({ body: z.string().trim().min(1).max(5000) });
export type SubmitHomeworkRequest = z.infer<typeof SubmitHomeworkRequest>;

/** lesson player (catalog + enrollment) */
export const LessonProgressState = z.object({
  views: z.number().int(), viewsLeft: z.number().int().nullable(), positionSec: z.number().int(), progressPct: z.number().int(), completed: z.boolean(),
});
export type LessonProgressState = z.infer<typeof LessonProgressState>;
export const LessonPlayer = z.object({
  lesson: z.object({
    id: Id, title: z.string(), type: z.enum(['VIDEO', 'PDF', 'EXAM', 'LIVE_RECORDING']),
    durationSec: z.number().int().nullable(), maxViews: z.number().int().nullable(),
  }),
  course: z.object({ id: Id, title: z.string() }),
  chapter: z.object({ id: Id, title: z.string() }),
  /** Lessons of the same chapter in order, with the caller's completion. */
  siblings: z.array(z.object({ id: Id, title: z.string(), type: z.string(), durationSec: z.number().int().nullable(), completed: z.boolean() })),
  progress: LessonProgressState,
});
export type LessonPlayer = z.infer<typeof LessonPlayer>;
export const LessonProgressRequest = z.object({
  /** Playback position reached (seconds). */
  positionSec: z.number().int().min(0),
  completed: z.boolean().default(false),
  /** true on the first report of a new playback: counts one view against maxViews. */
  newView: z.boolean().default(false),
});
export type LessonProgressRequest = z.infer<typeof LessonProgressRequest>;
