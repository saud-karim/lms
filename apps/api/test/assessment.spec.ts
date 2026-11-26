import { DomainError } from '../src/shared/errors/domain-error';
import { assertCanSubmit, attemptEndsAt, examStatus, gradeAnswers, toStudentQuestion } from '../src/domains/assessment/domain/grading';
import { buildServices, seedTwoTenants } from './harness';

describe('grading (pure rules)', () => {
  const qs = [
    { id: 'q1', text: 'a', choices: ['x', 'y', 'z', 'w'], correctIndex: 1 },
    { id: 'q2', text: 'b', choices: ['x', 'y', 'z', 'w'], correctIndex: 3 },
    { id: 'q3', text: 'c', choices: ['x', 'y'], correctIndex: 0 },
  ];

  it('scores one point per correct answer, nulls and out-of-range as wrong', () => {
    const r = gradeAnswers(qs, [
      { questionId: 'q1', choiceIndex: 1 },
      { questionId: 'q2', choiceIndex: null },
      { questionId: 'q3', choiceIndex: 9 },
    ]);
    expect(r).toMatchObject({ score: 1, max: 3 });
    expect(r.graded.map((g) => g.chosen)).toEqual([1, null, null]);
  });

  it('ignores unknown questions and keeps the first answer per question', () => {
    const r = gradeAnswers(qs, [
      { questionId: 'q1', choiceIndex: 1 },
      { questionId: 'q1', choiceIndex: 0 },
      { questionId: 'nope', choiceIndex: 0 },
    ]);
    expect(r.score).toBe(1);
    expect(r.graded).toHaveLength(3);
  });

  it('student projection never carries correctIndex', () => {
    const q = { id: 'q', text: 't', choices: ['a', 'b'], difficulty: 'EASY' as const, chapterTitle: null, correctIndex: 1, tenantId: 't' };
    const projected = toStudentQuestion(q);
    expect(projected).not.toHaveProperty('correctIndex');
    expect(Object.keys(projected).sort()).toEqual(['chapterTitle', 'choices', 'difficulty', 'id', 'text']);
  });

  it('derives exam status from the clock', () => {
    const exam = { state: 'PUBLISHED' as const, opensAt: new Date(1000), closesAt: new Date(2000) };
    expect(examStatus(exam, new Date(500))).toBe('SCHEDULED');
    expect(examStatus(exam, new Date(1500))).toBe('OPEN');
    expect(examStatus(exam, new Date(2000))).toBe('CLOSED');
    expect(examStatus({ ...exam, state: 'DRAFT' }, new Date(1500))).toBe('DRAFT');
  });

  it('attempt ends at duration but never after the exam closes', () => {
    expect(attemptEndsAt(new Date(0), 30, new Date(10 * 60_000)).getTime()).toBe(10 * 60_000);
    expect(attemptEndsAt(new Date(0), 30, new Date(60 * 60_000)).getTime()).toBe(30 * 60_000);
  });

  it('rejects submission after endsAt and double submission', () => {
    const endsAt = new Date(1000);
    expect(() => assertCanSubmit({ submittedAt: null, endsAt }, new Date(1000))).not.toThrow();
    expect(() => assertCanSubmit({ submittedAt: null, endsAt }, new Date(1001))).toThrow(expect.objectContaining({ code: 'ATTEMPT_EXPIRED' }));
    expect(() => assertCanSubmit({ submittedAt: new Date(10), endsAt }, new Date(10))).toThrow(expect.objectContaining({ code: 'ALREADY_SUBMITTED' }));
  });
});

describe('AssessmentService attempts', () => {
  async function setup() {
    const s = buildServices();
    const t = await seedTwoTenants(s.db);
    const questionIds: string[] = [];
    for (let i = 0; i < 3; i++) {
      const q = await s.db.question.create({
        data: { tenantId: t.A.tenantId, courseId: t.A.courseId, chapterTitle: 'ch', text: `Q${i}`, choices: ['a', 'b', 'c', 'd'], correctIndex: i, difficulty: 'EASY' },
      });
      questionIds.push(q.id as string);
    }
    const exam = await s.assessment.createExam(t.A.tenantId, {
      title: 'Quiz', courseId: t.A.courseId, opensAt: new Date(s.clock.current.getTime() - 60_000).toISOString(), durationMin: 10, questionIds, publish: true,
    });
    return { ...s, t, examId: exam.id, questionIds };
  }

  it('start returns questions without the answer key', async () => {
    const { assessment, t, examId } = await setup();
    const start = await assessment.startAttempt(t.A.tenantId, t.A.studentId, examId);
    expect(start.questions).toHaveLength(3);
    expect(JSON.stringify(start)).not.toContain('correctIndex');
    for (const q of start.questions) expect(q).not.toHaveProperty('correctIndex');
  });

  it('grades a submission and persists the score', async () => {
    const { assessment, t, examId, questionIds, db } = await setup();
    const { attemptId } = await assessment.startAttempt(t.A.tenantId, t.A.studentId, examId);
    const result = await assessment.submitAttempt(t.A.tenantId, t.A.studentId, attemptId, {
      answers: [{ questionId: questionIds[0], choiceIndex: 0 }, { questionId: questionIds[1], choiceIndex: 1 }, { questionId: questionIds[2], choiceIndex: 0 }],
    });
    expect(result).toMatchObject({ score: 2, max: 3 });
    expect(result.review.map((r) => r.correct)).toEqual([0, 1, 2]);
    const stored = await db.attempt.findFirst({ where: { id: attemptId } });
    expect(stored).toMatchObject({ score: 2, max: 3 });
    await expect(assessment.submitAttempt(t.A.tenantId, t.A.studentId, attemptId, { answers: [] })).rejects.toMatchObject({ code: 'ALREADY_SUBMITTED' });
  });

  it('cannot submit after endsAt', async () => {
    const { assessment, t, examId, clock } = await setup();
    const { attemptId } = await assessment.startAttempt(t.A.tenantId, t.A.studentId, examId);
    clock.advance(10 * 60_000 + 1);
    await expect(assessment.submitAttempt(t.A.tenantId, t.A.studentId, attemptId, { answers: [] })).rejects.toMatchObject({ code: 'ATTEMPT_EXPIRED', status: 409 });
  });

  it('is tenant-isolated: tenant B cannot see or start tenant A exams', async () => {
    const { assessment, t, examId } = await setup();
    await expect(assessment.startAttempt(t.B.tenantId, t.B.studentId, examId)).rejects.toBeInstanceOf(DomainError);
    expect(await assessment.listExams({ userId: t.B.teacherId, tenantId: t.B.tenantId, role: 'OWNER' })).toEqual([]);
    expect(await assessment.questionBank(t.B.tenantId)).toEqual([]);
    expect(await assessment.listExams({ userId: t.A.teacherId, tenantId: t.A.tenantId, role: 'OWNER' })).toHaveLength(1);
  });
});
