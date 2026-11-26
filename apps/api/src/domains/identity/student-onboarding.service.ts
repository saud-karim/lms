import { Injectable } from '@nestjs/common';
import type { CreateStudentRequest, CreateStudentResponse } from '@hessa/contracts';
import { Errors } from '../../shared/errors/domain-error';
import { SmsSender } from '../../shared/sms/sms-sender';
import { AttendanceService, Placement } from '../attendance/attendance.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { UsersService } from './users/users.service';

/**
 * Registers a person into the academy: user account (identity) + STUDENT membership (tenancy)
 * + group placement (attendance) + optional parent link. Orchestrates; each domain owns its writes.
 * New accounts get a random temporary password (returned once to the teacher and sent by SMS) and
 * mustChangePassword=true, which the API enforces until the user picks their own password.
 */
@Injectable()
export class StudentOnboardingService {
  constructor(
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly attendance: AttendanceService,
    private readonly sms: SmsSender,
  ) {}

  async createStudent(tenantId: string, dto: CreateStudentRequest): Promise<CreateStudentResponse> {
    if (dto.parentPhone && dto.parentPhone === dto.phone) throw Errors.invalid('PARENT_PHONE_SAME', 'رقم ولي الأمر لازم يختلف عن رقم الطالب');
    const { user, temporaryPassword } = await this.users.findOrCreateWithTemporaryPassword({ name: dto.name, phone: dto.phone });
    if (temporaryPassword) await sendTemporaryPassword(this.sms, user.phone, temporaryPassword);
    const member = await this.tenancy.addStudent(tenantId, user.id, dto.grade);
    let placement: Placement | null = null;
    if (dto.groupId) placement = await this.attendance.addToGroup(tenantId, dto.groupId, user.id);
    let parentTemporaryPassword: string | null = null;
    if (dto.parentPhone) {
      const created = await this.users.findOrCreateWithTemporaryPassword({ name: dto.parentName ?? `ولي أمر ${dto.name}`, phone: dto.parentPhone });
      const parent = created.user;
      parentTemporaryPassword = created.temporaryPassword;
      if (parentTemporaryPassword) await sendTemporaryPassword(this.sms, parent.phone, parentTemporaryPassword);
      await this.tenancy.linkParent(tenantId, parent.id, user.id);
    }
    return {
      id: user.id, name: user.name, phone: user.phone, code: member.studentCode,
      centerName: placement?.centerName ?? null, groupName: placement?.groupName ?? null,
      avgScore: null, attendanceRate: null, missingHomework: 0, paymentStatus: 'PAID', status: 'REGULAR',
      temporaryPassword, parentTemporaryPassword,
    };
  }
}

/** Best effort: the teacher also gets the password in the response, so an SMS failure does not fail onboarding. */
export async function sendTemporaryPassword(sms: SmsSender, phone: string, password: string): Promise<void> {
  try {
    await sms.send(phone, `حسابك في حصّة جاهز. كلمة السر المؤقتة: ${password} — هتغيّرها أول ما تدخل. متشاركهاش مع حد.`);
  } catch {
    /* delivery failure is not fatal */
  }
}
