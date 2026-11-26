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
