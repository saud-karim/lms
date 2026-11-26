import { Injectable } from '@nestjs/common';
import {
  AttemptResult, AttemptStart, CreateExamRequest, ExamDetail, ExamResults, ExamSummary, QuestionRequest, SubmitAttemptRequest, TeacherQuestion,
  UpdateExamRequest,
} from '@hessa/contracts';
import type { Attempt, Exam } from '@prisma/client';
import type { z } from 'zod';
import { AuthUser } from '../../shared/auth/auth-user';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { round1 } from '../../shared/page';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CatalogService } from '../catalog/catalog.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { UsersService } from '../identity/users/users.service';
import { assertCanSubmit, attemptEndsAt, examStatus, ExamStatus, gradeAnswers, scorePct, toStudentQuestion } from './domain/grading';

/** Exams stay open for a day after opensAt unless specified otherwise (contract has no close field). */
const EXAM_WINDOW_MS = 24 * 3_600_000;

export interface ExamRef { id: string; courseId: string; title: string; opensAt: Date; closesAt: Date; durationMin: number; status: ExamStatus }
export interface AttemptRef { examId: string; studentId: string; score: number; max: number; submittedAt: Date }

/** Owns Question bank, Exam, Attempt and AttemptAnswer, including MCQ auto-grading. */
@Injectable()
export class AssessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly enrollment: EnrollmentService,
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  async questionBank(tenantId: string): Promise<z.infer<typeof TeacherQuestion>[]> {
    const rows = await this.prisma.question.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } });
    return rows.map((q) => ({ ...toStudentQuestion(q), correctIndex: q.correctIndex }));
  }

  async listExams(user: AuthUser): Promise<ExamSummary[]> {
    let exams: Exam[];
    if (user.role === 'STUDENT') {
      const courseIds = await this.enrollment.courseIdsForStudent(user.tenantId, user.userId);
      exams = await this.prisma.exam.findMany({ where: { tenantId: user.tenantId, courseId: { in: courseIds }, state: 'PUBLISHED' }, orderBy: { opensAt: 'desc' } });
    } else {
      exams = await this.prisma.exam.findMany({ where: { tenantId: user.tenantId }, orderBy: { opensAt: 'desc' } });
    }
    return this.summaries(user.tenantId, exams);
  }

  async createExam(tenantId: string, dto: z.infer<typeof CreateExamRequest>): Promise<ExamSummary> {
    await this.catalog.requireCourse(tenantId, dto.courseId);
    const questionIds = [...new Set(dto.questionIds)];
    const found = await this.prisma.question.count({ where: { tenantId, id: { in: questionIds } } });
    if (found !== questionIds.length) throw Errors.invalid('UNKNOWN_QUESTIONS', 'بعض الأسئلة غير موجودة في بنك الأسئلة');
    const opensAt = new Date(dto.opensAt);
    if (Number.isNaN(opensAt.getTime())) throw Errors.invalid('VALIDATION_ERROR', 'موعد الامتحان غير صالح');
    const exam = await this.prisma.$transaction(async (tx) => {
      const created = await tx.exam.create({
        data: {
          tenantId, courseId: dto.courseId, title: dto.title, opensAt, closesAt: new Date(opensAt.getTime() + EXAM_WINDOW_MS),
          durationMin: dto.durationMin, state: dto.publish === false ? 'DRAFT' : 'PUBLISHED',
        },
      });
      await tx.examQuestion.createMany({ data: questionIds.map((questionId, i) => ({ tenantId, examId: created.id, questionId, position: i + 1 })) });
      return created;
    });
    return (await this.summaries(tenantId, [exam]))[0];
  }

  async createQuestion(tenantId: string, dto: QuestionRequest): Promise<z.infer<typeof TeacherQuestion>> {
    const q = await this.prisma.question.create({
      data: { tenantId, courseId: null, chapterTitle: dto.chapterTitle, text: dto.text, choices: dto.choices, correctIndex: dto.correctIndex, difficulty: dto.difficulty },
    });
    return { ...toStudentQuestion(q), correctIndex: q.correctIndex };
  }

  /** Editing a question that already has answers would silently regrade nothing — block it. */
  async updateQuestion(tenantId: string, id: string, dto: QuestionRequest): Promise<z.infer<typeof TeacherQuestion>> {
    await this.requireQuestion(tenantId, id);
    if ((await this.prisma.attemptAnswer.count({ where: { tenantId, questionId: id } })) > 0) {
      throw Errors.conflict('QUESTION_ANSWERED', 'السؤال ده اتجاوب عليه في امتحان — اعمل سؤال جديد بدل ما تعدّله');
    }
    await this.prisma.question.updateMany({
      where: { id, tenantId },
      data: { text: dto.text, choices: dto.choices, correctIndex: dto.correctIndex, difficulty: dto.difficulty, chapterTitle: dto.chapterTitle },
    });
    const q = await this.requireQuestion(tenantId, id);
    return { ...toStudentQuestion(q), correctIndex: q.correctIndex };
  }

  async deleteQuestion(tenantId: string, id: string): Promise<void> {
    await this.requireQuestion(tenantId, id);
    if ((await this.prisma.examQuestion.count({ where: { tenantId, questionId: id } })) > 0) {
      throw Errors.conflict('QUESTION_IN_USE', 'السؤال مستخدم في امتحان — شيله من الامتحان الأول');
    }
    await this.prisma.question.deleteMany({ where: { id, tenantId } });
  }

  async examDetail(tenantId: string, examId: string): Promise<ExamDetail> {
    const exam = await this.requireExam(tenantId, examId);
    const [links, attemptsCount] = await Promise.all([
      this.prisma.examQuestion.findMany({ where: { tenantId, examId }, orderBy: { position: 'asc' } }),
      this.prisma.attempt.count({ where: { tenantId, examId } }),
    ]);
    return {
      id: exam.id, title: exam.title, courseId: exam.courseId, opensAt: exam.opensAt.toISOString(), durationMin: exam.durationMin,
      state: exam.state, questionIds: links.map((l) => l.questionId), attemptsCount,
    };
  }

  /** Title/time edits are always allowed; the question set is frozen once any student started an attempt. */
  async updateExam(tenantId: string, examId: string, dto: UpdateExamRequest): Promise<{ summary: ExamSummary; changed: string[] }> {
    const exam = await this.requireExam(tenantId, examId);
    const changed: string[] = [];
    let opensAt: Date | undefined;
    if (dto.opensAt !== undefined) {
      opensAt = new Date(dto.opensAt);
      if (Number.isNaN(opensAt.getTime())) throw Errors.invalid('VALIDATION_ERROR', 'موعد الامتحان غير صالح');
    }
    if (dto.questionIds) {
      if ((await this.prisma.attempt.count({ where: { tenantId, examId } })) > 0) {
        throw Errors.conflict('EXAM_HAS_ATTEMPTS', 'في طلاب بدأوا الامتحان — مينفعش تغيّر الأسئلة دلوقتي');
      }
      const questionIds = [...new Set(dto.questionIds)];
      const found = await this.prisma.question.count({ where: { tenantId, id: { in: questionIds } } });
      if (found !== questionIds.length) throw Errors.invalid('UNKNOWN_QUESTIONS', 'بعض الأسئلة غير موجودة في بنك الأسئلة');
      await this.prisma.$transaction(async (tx) => {
        await tx.examQuestion.deleteMany({ where: { tenantId, examId } });
        await tx.examQuestion.createMany({ data: questionIds.map((questionId, i) => ({ tenantId, examId, questionId, position: i + 1 })) });
      });
      changed.push('questionIds');
    }
    const data: { title?: string; opensAt?: Date; closesAt?: Date; durationMin?: number } = {};
    if (dto.title !== undefined) { data.title = dto.title; changed.push('title'); }
    if (opensAt) { data.opensAt = opensAt; data.closesAt = new Date(opensAt.getTime() + EXAM_WINDOW_MS); changed.push('opensAt'); }
    if (dto.durationMin !== undefined) { data.durationMin = dto.durationMin; changed.push('durationMin'); }
    if (Object.keys(data).length) await this.prisma.exam.updateMany({ where: { id: exam.id, tenantId }, data });
    return { summary: (await this.summaries(tenantId, [await this.requireExam(tenantId, examId)]))[0], changed };
  }

  async publishExam(tenantId: string, examId: string): Promise<ExamSummary> {
    await this.requireExam(tenantId, examId);
    if ((await this.prisma.examQuestion.count({ where: { tenantId, examId } })) === 0) throw Errors.invalid('EXAM_EMPTY', 'ضيف أسئلة للامتحان الأول');
    await this.prisma.exam.updateMany({ where: { id: examId, tenantId }, data: { state: 'PUBLISHED' } });
    return (await this.summaries(tenantId, [await this.requireExam(tenantId, examId)]))[0];
  }

  private async requireQuestion(tenantId: string, id: string) {
    const q = await this.prisma.question.findFirst({ where: { id, tenantId } });
    if (!q) throw Errors.notFound('السؤال');
    return q;
  }

  async results(tenantId: string, examId: string): Promise<z.infer<typeof ExamResults>> {
    const exam = await this.requireExam(tenantId, examId);
    const [summary] = await this.summaries(tenantId, [exam]);
    const attempts = (await this.prisma.attempt.findMany({ where: { tenantId, examId, submittedAt: { not: null } } })) as (Attempt & { score: number })[];
    const buckets = [
      { bucket: '0-49', min: 0, max: 50 }, { bucket: '50-64', min: 50, max: 65 }, { bucket: '65-74', min: 65, max: 75 },
      { bucket: '75-84', min: 75, max: 85 }, { bucket: '85-100', min: 85, max: 101 },
    ];
    const pcts = attempts.map((a) => ({ a, pct: scorePct(a.score ?? 0, a.max) }));
    const distribution = buckets.map((b) => ({ bucket: b.bucket, count: pcts.filter((p) => p.pct >= b.min && p.pct < b.max).length }));
    const names = await this.users.namesByIds(attempts.map((a) => a.studentId));
    const top = [...pcts].sort((x, y) => y.pct - x.pct).slice(0, 5).map((p) => ({ studentName: names.get(p.a.studentId) ?? '', score: round1(p.pct) }));

    const answers = attempts.length
      ? await this.prisma.attemptAnswer.findMany({ where: { tenantId, attemptId: { in: attempts.map((a) => a.id) } } })
      : [];
    const stats = new Map<string, { right: number; total: number }>();
    for (const ans of answers) {
      const s = stats.get(ans.questionId) ?? { right: 0, total: 0 };
      s.total += 1;
      if (ans.correct) s.right += 1;
      stats.set(ans.questionId, s);
    }
    const questions = stats.size ? await this.prisma.question.findMany({ where: { tenantId, id: { in: [...stats.keys()] } } }) : [];
    const textOf = new Map(questions.map((q) => [q.id, q.text]));
    const hardest = [...stats.entries()]
      .map(([qid, s]) => ({ questionText: textOf.get(qid) ?? '', correctRate: round1((s.right / s.total) * 100) }))
      .sort((a, b) => a.correctRate - b.correctRate)
      .slice(0, 5);
    return { exam: summary, distribution, top, hardest };
  }

  /** Starts (or resumes) the student's single attempt. Questions are sanitized: no correctIndex. */
  async startAttempt(tenantId: string, studentId: string, examId: string): Promise<z.infer<typeof AttemptStart>> {
    const now = this.clock.now();
    const exam = await this.requireExam(tenantId, examId);
    if (examStatus(exam, now) !== 'OPEN') throw Errors.conflict('EXAM_NOT_OPEN', 'الامتحان غير متاح الآن');
    if (!(await this.enrollment.isEnrolled(tenantId, exam.courseId, studentId))) throw Errors.forbidden('أنت غير مشترك في هذا الكورس');

    let attempt = await this.prisma.attempt.findFirst({ where: { tenantId, examId, studentId } });
    if (attempt?.submittedAt) throw Errors.conflict('ALREADY_SUBMITTED', 'تم تسليم هذا الامتحان بالفعل');
    if (attempt && now > attempt.endsAt) throw Errors.conflict('ATTEMPT_EXPIRED', 'انتهى وقت الامتحان');
    const questions = await this.examQuestions(tenantId, examId);
    if (!attempt) {
      attempt = await this.prisma.attempt.create({
        data: { tenantId, examId, studentId, startedAt: now, endsAt: attemptEndsAt(now, exam.durationMin, exam.closesAt), max: questions.length },
      });
    }
    return { attemptId: attempt.id, endsAt: attempt.endsAt.toISOString(), questions: questions.map(toStudentQuestion) };
  }

  async submitAttempt(tenantId: string, studentId: string, attemptId: string, dto: z.infer<typeof SubmitAttemptRequest>): Promise<AttemptResult> {
    const now = this.clock.now();
    const attempt = await this.prisma.attempt.findFirst({ where: { id: attemptId, tenantId, studentId } });
    if (!attempt) throw Errors.notFound('محاولة الامتحان');
    assertCanSubmit(attempt, now);
    const questions = await this.examQuestions(tenantId, attempt.examId);
    const result = gradeAnswers(questions, dto.answers);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.attempt.updateMany({
        where: { id: attempt.id, tenantId, submittedAt: null },
        data: { submittedAt: now, score: result.score, max: result.max },
      });
      if (claimed.count === 0) throw Errors.conflict('ALREADY_SUBMITTED', 'تم تسليم هذا الامتحان بالفعل');
      await tx.attemptAnswer.createMany({
        data: result.graded.map((g) => ({ tenantId, attemptId: attempt.id, questionId: g.questionId, choiceIndex: g.chosen, correct: g.isCorrect })),
      });
    });
    return {
      score: result.score, max: result.max,
      review: result.graded.map((g) => ({ questionId: g.questionId, text: g.text, choices: g.choices, chosen: g.chosen, correct: g.correct })),
    };
  }

  // ── read helpers for reporting ──

  async examRefs(tenantId: string): Promise<ExamRef[]> {
    const now = this.clock.now();
    const exams = await this.prisma.exam.findMany({ where: { tenantId, state: 'PUBLISHED' }, orderBy: { opensAt: 'asc' } });
    return exams.map((e) => ({ id: e.id, courseId: e.courseId, title: e.title, opensAt: e.opensAt, closesAt: e.closesAt, durationMin: e.durationMin, status: examStatus(e, now) }));
  }

  async submittedAttempts(tenantId: string, studentId?: string): Promise<AttemptRef[]> {
    const rows = await this.prisma.attempt.findMany({
      where: { tenantId, submittedAt: { not: null }, ...(studentId ? { studentId } : {}) }, orderBy: { submittedAt: 'asc' },
    });
    return rows.map((a) => ({ examId: a.examId, studentId: a.studentId, score: a.score ?? 0, max: a.max, submittedAt: a.submittedAt as Date }));
  }

  // ── internals ──

  private async requireExam(tenantId: string, examId: string): Promise<Exam> {
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw Errors.notFound('الامتحان');
    return exam;
  }

  private async examQuestions(tenantId: string, examId: string) {
    const links = await this.prisma.examQuestion.findMany({ where: { tenantId, examId }, orderBy: { position: 'asc' } });
    if (links.length === 0) return [];
    const rows = await this.prisma.question.findMany({ where: { tenantId, id: { in: links.map((l) => l.questionId) } } });
    const byId = new Map(rows.map((q) => [q.id, q]));
    return links.map((l) => byId.get(l.questionId)).filter((q): q is NonNullable<typeof q> => !!q);
  }

  private async summaries(tenantId: string, exams: Exam[]): Promise<ExamSummary[]> {
    if (exams.length === 0) return [];
    const now = this.clock.now();
    const ids = exams.map((e) => e.id);
    const [links, attempts, titles] = await Promise.all([
      this.prisma.examQuestion.findMany({ where: { tenantId, examId: { in: ids } } }),
      this.prisma.attempt.findMany({ where: { tenantId, examId: { in: ids }, submittedAt: { not: null } } }),
      this.catalog.courseTitles(tenantId, [...new Set(exams.map((e) => e.courseId))]),
    ]);
    return exams.map((e) => {
      const mine = attempts.filter((a) => a.examId === e.id);
      const avg = mine.length ? round1(mine.reduce((s, a) => s + scorePct(a.score ?? 0, a.max), 0) / mine.length) : null;
      return {
        id: e.id, title: e.title, courseTitle: titles.get(e.courseId) ?? '', opensAt: e.opensAt.toISOString(), durationMin: e.durationMin,
        questionsCount: links.filter((l) => l.examId === e.id).length, status: examStatus(e, now), submissions: mine.length, avgScore: avg,
      };
    });
  }
}
