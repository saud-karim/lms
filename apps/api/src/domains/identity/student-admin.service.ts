import { Injectable } from '@nestjs/common';
import type { LinkParentRequest, LinkParentResponse, UpdateStudentRequest } from '@hessa/contracts';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SmsSender } from '../../shared/sms/sms-sender';
import { AttendanceService } from '../attendance/attendance.service';
import { AuditService } from '../audit/audit.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { sendTemporaryPassword } from './student-onboarding.service';
import { UsersService } from './users/users.service';

/**
 * Teacher-side management of an existing student: profile edit, (de)activation and parent links.
 * Orchestrates identity (name), tenancy (grade, membership, parent links) and attendance (group).
 */
@Injectable()
export class StudentAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly attendance: AttendanceService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly sms: SmsSender,
  ) {}

  async update(tenantId: string, studentId: string, dto: UpdateStudentRequest): Promise<void> {
    await this.tenancy.getStudent(tenantId, studentId);
    if (dto.name) await this.users.rename(studentId, dto.name);
    if (dto.grade) await this.tenancy.setStudentGrade(tenantId, studentId, dto.grade);
    if (dto.groupId !== undefined) await this.attendance.setStudentGroup(tenantId, studentId, dto.groupId);
  }

  /** Deactivation also ends the student's sessions in this tenant. */
  async setActive(tenantId: string, actorId: string, studentId: string, active: boolean): Promise<void> {
    const now = this.clock.now();
    await this.tenancy.setStudentActive(tenantId, studentId, active, now);
    if (!active) {
      await this.prisma.refreshToken.updateMany({ where: { tenantId, userId: studentId, revokedAt: null }, data: { revokedAt: now } });
    }
    await this.audit.record({ tenantId, actorId, action: active ? 'student.reactivate' : 'student.deactivate', targetType: 'student', targetId: studentId });
  }

  /** Finds or creates the parent account (random temporary password, must change on first login) and links it. */
  async linkParent(tenantId: string, actorId: string, studentId: string, dto: LinkParentRequest): Promise<LinkParentResponse> {
    const student = await this.tenancy.getStudent(tenantId, studentId);
    const studentUser = await this.users.findById(student.userId);
    if (studentUser?.phone === dto.phone) throw Errors.invalid('PARENT_PHONE_SAME', 'رقم ولي الأمر لازم يختلف عن رقم الطالب');
    const { user: parent, temporaryPassword } = await this.users.findOrCreateWithTemporaryPassword({
      name: dto.name ?? `ولي أمر ${studentUser?.name ?? ''}`.trim(), phone: dto.phone,
    });
    if (temporaryPassword) await sendTemporaryPassword(this.sms, parent.phone, temporaryPassword);
    await this.tenancy.linkParent(tenantId, parent.id, studentId);
    await this.audit.record({ tenantId, actorId, action: 'parent.link', targetType: 'student', targetId: studentId, meta: { parentId: parent.id } });
    // An existing account's stored name is not echoed back (it may belong to another academy).
    return { parentId: parent.id, name: temporaryPassword ? parent.name : (dto.name ?? 'ولي الأمر'), phone: parent.phone, temporaryPassword };
  }

  async unlinkParent(tenantId: string, actorId: string, studentId: string, parentId: string): Promise<void> {
    await this.tenancy.getStudent(tenantId, studentId);
    await this.tenancy.unlinkParent(tenantId, parentId, studentId);
    await this.audit.record({ tenantId, actorId, action: 'parent.unlink', targetType: 'student', targetId: studentId, meta: { parentId } });
  }
}
