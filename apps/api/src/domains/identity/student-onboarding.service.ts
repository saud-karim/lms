import { Injectable } from '@nestjs/common';
import type { CreateStudentRequest, StudentRow } from '@hessa/contracts';
import { Errors } from '../../shared/errors/domain-error';
import { AttendanceService, Placement } from '../attendance/attendance.service';
import { TenancyService } from '../tenancy/tenancy.service';
import { UsersService } from './users/users.service';

/**
 * Registers a person into the academy: user account (identity) + STUDENT membership (tenancy)
 * + group placement (attendance) + optional parent link. Orchestrates; each domain owns its writes.
 * v1: the initial password of new accounts is the phone number (no reset/change route in contracts yet).
 */
@Injectable()
export class StudentOnboardingService {
  constructor(
    private readonly users: UsersService,
    private readonly tenancy: TenancyService,
    private readonly attendance: AttendanceService,
  ) {}

  async createStudent(tenantId: string, dto: CreateStudentRequest): Promise<StudentRow> {
    if (dto.parentPhone && dto.parentPhone === dto.phone) throw Errors.invalid('PARENT_PHONE_SAME', 'رقم ولي الأمر لازم يختلف عن رقم الطالب');
    const user = await this.users.findOrCreate({ name: dto.name, phone: dto.phone, initialPassword: dto.phone });
    const member = await this.tenancy.addStudent(tenantId, user.id, dto.grade);
    let placement: Placement | null = null;
    if (dto.groupId) placement = await this.attendance.addToGroup(tenantId, dto.groupId, user.id);
    if (dto.parentPhone) {
      const parent = await this.users.findOrCreate({ name: dto.parentName ?? `ولي أمر ${dto.name}`, phone: dto.parentPhone, initialPassword: dto.parentPhone });
      await this.tenancy.linkParent(tenantId, parent.id, user.id);
    }
    return {
      id: user.id, name: user.name, phone: user.phone, code: member.studentCode,
      centerName: placement?.centerName ?? null, groupName: placement?.groupName ?? null,
      avgScore: null, attendanceRate: null, missingHomework: 0, paymentStatus: 'PAID', status: 'REGULAR',
    };
  }
}
