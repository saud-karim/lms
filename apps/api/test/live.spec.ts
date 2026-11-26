import { recordingState } from '../src/domains/live/domain/recording-processing';
import { buildServices, seedTwoTenants } from './harness';

describe('recording processing (time-derived)', () => {
  const created = new Date(0);
  it('is PROCESSING with proportional progress, READY after processingMs', () => {
    expect(recordingState(created, 20_000, new Date(0))).toEqual({ status: 'PROCESSING', progress: 0 });
    expect(recordingState(created, 20_000, new Date(10_000))).toEqual({ status: 'PROCESSING', progress: 50 });
    expect(recordingState(created, 20_000, new Date(20_000))).toEqual({ status: 'READY', progress: 100 });
  });
});

describe('LiveService', () => {
  async function liveSession() {
    const s = buildServices();
    const t = await seedTwoTenants(s.db);
    const session = await s.live.schedule(t.A.tenantId, {
      title: 'الألكينات', courseId: t.A.courseId, startsAt: s.clock.now().toISOString(), durationMin: 60, audience: '3 ث', recordAutomatically: true,
    });
    return { ...s, t, sessionId: session.id };
  }

  it('ending a live session creates a PROCESSING recording', async () => {
    const { live, t, sessionId, clock } = await liveSession();
    await live.start(t.A.tenantId, sessionId);
    clock.advance(45 * 60_000);
    const rec = await live.end(t.A.tenantId, sessionId);
    expect(rec).toMatchObject({ status: 'PROCESSING', progress: 0, liveSessionId: sessionId, durationSec: 2700, attachedLessonId: null });
    await expect(live.end(t.A.tenantId, sessionId)).rejects.toMatchObject({ code: 'NOT_LIVE' });
    clock.advance(20_000);
    expect((await live.listRecordings(t.A.tenantId))[0]).toMatchObject({ status: 'READY', progress: 100 });
  });

  it('attaching a READY recording creates a LIVE_RECORDING lesson in the chapter', async () => {
    const { live, catalog, t, sessionId, clock } = await liveSession();
    await live.start(t.A.tenantId, sessionId);
    const rec = await live.end(t.A.tenantId, sessionId);
    await expect(live.attach(t.A.tenantId, rec.id, { chapterId: t.A.chapterId, title: 'تسجيل الألكينات' })).rejects.toMatchObject({ code: 'RECORDING_NOT_READY' });

    clock.advance(21_000);
    const lesson = await live.attach(t.A.tenantId, rec.id, { chapterId: t.A.chapterId, title: 'تسجيل الألكينات' });
    expect(lesson).toMatchObject({ type: 'LIVE_RECORDING', chapterId: t.A.chapterId, title: 'تسجيل الألكينات', maxViews: null });
    const course = await catalog.getCourse({ userId: t.A.teacherId, tenantId: t.A.tenantId, role: 'OWNER' }, t.A.courseId);
    expect(course.chapters[0].lessons.map((l) => l.id)).toContain(lesson.id);
    expect((await live.listRecordings(t.A.tenantId))[0].attachedLessonId).toBe(lesson.id);
    await expect(live.attach(t.A.tenantId, rec.id, { chapterId: t.A.chapterId, title: 'again' })).rejects.toMatchObject({ code: 'ALREADY_ATTACHED' });
  });

  it('cannot attach into another tenant’s chapter or touch another tenant’s session', async () => {
    const { live, t, sessionId, clock } = await liveSession();
    await expect(live.start(t.B.tenantId, sessionId)).rejects.toMatchObject({ status: 404 });
    await live.start(t.A.tenantId, sessionId);
    const rec = await live.end(t.A.tenantId, sessionId);
    clock.advance(21_000);
    await expect(live.attach(t.A.tenantId, rec.id, { chapterId: t.B.chapterId, title: 'x' })).rejects.toMatchObject({ status: 404 });
    await expect(live.attach(t.B.tenantId, rec.id, { chapterId: t.B.chapterId, title: 'x' })).rejects.toMatchObject({ status: 404 });
    expect(await live.listRecordings(t.B.tenantId)).toEqual([]);
  });
});
