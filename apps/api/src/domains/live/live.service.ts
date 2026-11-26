import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AttachRecordingRequest, Lesson, LiveSession, Recording, ScheduleLiveRequest } from '@hessa/contracts';
import type { LiveSession as LiveRow, Recording as RecordingRow } from '@prisma/client';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { startOfCairoDay, DAY_MS } from '../../shared/time';
import { CatalogService } from '../catalog/catalog.service';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { DEFAULT_PROCESSING_MS, recordingState } from './domain/recording-processing';

/** Fake meeting provider adapter (v1). Swap for a Google Meet port later. */
export function fakeMeetUrl(): string {
  const letters = 'abcdefghijkmnopqrstuvwxyz';
  const pick = (n: number) => Array.from(randomBytes(n), (b) => letters[b % letters.length]).join('');
  return `https://meet.google.com/${pick(3)}-${pick(4)}-${pick(3)}`;
}

export const toLiveSession = (s: LiveRow): LiveSession => ({
  id: s.id, title: s.title, courseId: s.courseId, startsAt: s.startsAt.toISOString(), durationMin: s.durationMin,
  meetUrl: s.meetUrl, audience: s.audience, invitedCount: s.invitedCount, status: s.status, recordAutomatically: s.recordAutomatically,
});

/** Owns LiveSession and Recording (PROCESSING → READY → attached as a LIVE_RECORDING lesson). */
@Injectable()
export class LiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly enrollment: EnrollmentService,
    private readonly tenancy: TenancyService,
    private readonly clock: Clock,
  ) {}

  async list(user: AuthUser): Promise<LiveSession[]> {
    const rows = await this.prisma.liveSession.findMany({
      where: { tenantId: user.tenantId, ...(user.role === 'STUDENT' ? { status: { not: 'ENDED' as const } } : {}) },
      orderBy: { startsAt: 'asc' },
    });
    return rows.map(toLiveSession);
  }

  async schedule(tenantId: string, dto: z.infer<typeof ScheduleLiveRequest>): Promise<LiveSession> {
    const startsAt = new Date(dto.startsAt);
    if (Number.isNaN(startsAt.getTime())) throw Errors.invalid('VALIDATION_ERROR', 'موعد البث غير صالح');
    let invitedCount: number;
    if (dto.courseId) {
      await this.catalog.requireCourse(tenantId, dto.courseId);
      invitedCount = (await this.enrollment.studentCountsByCourse(tenantId, [dto.courseId])).get(dto.courseId) ?? 0;
    } else {
      invitedCount = (await this.tenancy.listStudents(tenantId)).length;
    }
    const row = await this.prisma.liveSession.create({
      data: {
        tenantId, courseId: dto.courseId, title: dto.title, startsAt, durationMin: dto.durationMin, audience: dto.audience,
        recordAutomatically: dto.recordAutomatically, meetUrl: fakeMeetUrl(), invitedCount, status: 'SCHEDULED',
      },
    });
    return toLiveSession(row);
  }

  async start(tenantId: string, id: string): Promise<LiveSession> {
    const session = await this.requireSession(tenantId, id);
    if (session.status === 'ENDED') throw Errors.conflict('LIVE_ENDED', 'انتهى هذا البث');
    if (session.status === 'SCHEDULED') {
      await this.prisma.liveSession.updateMany({ where: { id, tenantId, status: 'SCHEDULED' }, data: { status: 'LIVE', startedAt: this.clock.now() } });
    }
    return toLiveSession(await this.requireSession(tenantId, id));
  }

  /** Ending a LIVE session creates its recording in PROCESSING. */
  async end(tenantId: string, id: string): Promise<Recording> {
    const now = this.clock.now();
    const session = await this.requireSession(tenantId, id);
    if (session.status !== 'LIVE') throw Errors.conflict('NOT_LIVE', 'البث لم يبدأ أو انتهى بالفعل');
    const startedAt = session.startedAt ?? session.startsAt;
    const recording = await this.prisma.$transaction(async (tx) => {
      const ended = await tx.liveSession.updateMany({ where: { id, tenantId, status: 'LIVE' }, data: { status: 'ENDED', endedAt: now } });
      if (ended.count === 0) throw Errors.conflict('NOT_LIVE', 'البث لم يبدأ أو انتهى بالفعل');
      return tx.recording.create({
        data: {
          tenantId, liveSessionId: id, title: session.title, processingMs: DEFAULT_PROCESSING_MS, createdAt: now,
          durationSec: Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000)), attachedLessonId: null,
        },
      });
    });
    return this.toRecording(recording, now);
  }

  async listRecordings(tenantId: string): Promise<Recording[]> {
    const now = this.clock.now();
    const rows = await this.prisma.recording.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' } });
    return rows.map((r) => this.toRecording(r, now));
  }

  /** Attaching a READY recording creates a LIVE_RECORDING lesson in the target chapter. */
  async attach(tenantId: string, recordingId: string, dto: z.infer<typeof AttachRecordingRequest>): Promise<Lesson> {
    const now = this.clock.now();
    const rec = await this.prisma.recording.findFirst({ where: { id: recordingId, tenantId } });
    if (!rec) throw Errors.notFound('التسجيل');
    if (rec.attachedLessonId) throw Errors.conflict('ALREADY_ATTACHED', 'التسجيل مضاف لكورس بالفعل');
    if (recordingState(rec.createdAt, rec.processingMs, now).status !== 'READY') throw Errors.conflict('RECORDING_NOT_READY', 'التسجيل لسه بيتجهز');
    const lesson = await this.catalog.addRecordingLesson(tenantId, dto.chapterId, dto.title, rec.durationSec);
    const claimed = await this.prisma.recording.updateMany({ where: { id: rec.id, tenantId, attachedLessonId: null }, data: { attachedLessonId: lesson.id } });
    if (claimed.count === 0) throw Errors.conflict('ALREADY_ATTACHED', 'التسجيل مضاف لكورس بالفعل');
    return lesson;
  }

  // ── read helpers for reporting ──

  async nextUpcoming(tenantId: string): Promise<LiveSession | null> {
    const now = this.clock.now();
    const rows = await this.prisma.liveSession.findMany({ where: { tenantId, status: { not: 'ENDED' }, startsAt: { gte: new Date(now.getTime() - 3 * 3_600_000) } }, orderBy: { startsAt: 'asc' }, take: 1 });
    return rows[0] ? toLiveSession(rows[0]) : null;
  }

  async sessionsToday(tenantId: string): Promise<LiveSession[]> {
    const start = startOfCairoDay(this.clock.now());
    const rows = await this.prisma.liveSession.findMany({ where: { tenantId, startsAt: { gte: start, lt: new Date(start.getTime() + DAY_MS) } }, orderBy: { startsAt: 'asc' } });
    return rows.map(toLiveSession);
  }

  private async requireSession(tenantId: string, id: string): Promise<LiveRow> {
    const s = await this.prisma.liveSession.findFirst({ where: { id, tenantId } });
    if (!s) throw Errors.notFound('البث');
    return s;
  }

  private toRecording(r: RecordingRow, now: Date): Recording {
    const state = recordingState(r.createdAt, r.processingMs, now);
    return {
      id: r.id, liveSessionId: r.liveSessionId, title: r.title, durationSec: r.durationSec, status: state.status,
      progress: state.progress, attachedLessonId: r.attachedLessonId, createdAt: r.createdAt.toISOString(),
    };
  }
}
