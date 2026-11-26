import type { Question as StudentQuestion } from '@hessa/contracts';
import { Errors } from '../../../shared/errors/domain-error';

export interface GradableQuestion { id: string; text: string; choices: string[]; correctIndex: number }
export interface SubmittedAnswer { questionId: string; choiceIndex: number | null }
export interface GradedQuestion { questionId: string; text: string; choices: string[]; chosen: number | null; correct: number; isCorrect: boolean }
export interface GradeResult { score: number; max: number; graded: GradedQuestion[] }

/** One point per correct MCQ. Answers for unknown questions are ignored; first answer per question wins. */
export function gradeAnswers(questions: GradableQuestion[], answers: SubmittedAnswer[]): GradeResult {
  const chosenById = new Map<string, number | null>();
  for (const a of answers) if (!chosenById.has(a.questionId)) chosenById.set(a.questionId, a.choiceIndex);
  const graded = questions.map((q) => {
    const raw = chosenById.get(q.id);
    const chosen = raw === undefined || raw === null || raw < 0 || raw >= q.choices.length ? null : raw;
    return { questionId: q.id, text: q.text, choices: q.choices, chosen, correct: q.correctIndex, isCorrect: chosen === q.correctIndex };
  });
  return { score: graded.filter((g) => g.isCorrect).length, max: questions.length, graded };
}

/** Explicit allow-list projection: the answer key (correctIndex) can never reach a student. */
export function toStudentQuestion(q: { id: string; text: string; choices: string[]; difficulty: 'EASY' | 'MEDIUM' | 'HARD'; chapterTitle: string | null }): StudentQuestion {
  return { id: q.id, text: q.text, choices: [...q.choices], difficulty: q.difficulty, chapterTitle: q.chapterTitle };
}

export type ExamStatus = 'DRAFT' | 'SCHEDULED' | 'OPEN' | 'CLOSED';

export function examStatus(exam: { state: 'DRAFT' | 'PUBLISHED'; opensAt: Date; closesAt: Date }, now: Date): ExamStatus {
  if (exam.state === 'DRAFT') return 'DRAFT';
  if (now < exam.opensAt) return 'SCHEDULED';
  if (now < exam.closesAt) return 'OPEN';
  return 'CLOSED';
}

/** An attempt ends after the exam duration, but never later than the exam's closing time. */
export function attemptEndsAt(now: Date, durationMin: number, closesAt: Date): Date {
  return new Date(Math.min(now.getTime() + durationMin * 60_000, closesAt.getTime()));
}

export function assertCanSubmit(attempt: { submittedAt: Date | null; endsAt: Date }, now: Date): void {
  if (attempt.submittedAt) throw Errors.conflict('ALREADY_SUBMITTED', 'تم تسليم هذا الامتحان بالفعل');
  if (now.getTime() > attempt.endsAt.getTime()) throw Errors.conflict('ATTEMPT_EXPIRED', 'انتهى وقت الامتحان');
}

export const scorePct = (score: number, max: number): number => (max > 0 ? (score / max) * 100 : 0);
