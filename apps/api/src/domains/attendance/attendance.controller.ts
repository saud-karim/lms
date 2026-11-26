import { Controller, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  AttendanceQuery, AttendanceRosterRow, Center, CenterRequest, Group, GroupRequest, ScanAttendanceRequest, ScanAttendanceResponse, SetAttendanceRequest,
  UpdateCenterRequest, UpdateGroupRequest,
} from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody, ZQuery } from '../../shared/validation/zod';
import { AuditService } from '../audit/audit.service';
import { AttendanceService } from './attendance.service';

@Controller()
@Roles('T')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService, private readonly audit: AuditService) {}

  @Get('centers')
  listCenters(@CurrentUser() user: AuthUser): Promise<Center[]> {
    return this.attendance.listCenters(user.tenantId);
  }

  @Post('centers')
  createCenter(@CurrentUser() user: AuthUser, @ZBody(CenterRequest) body: CenterRequest): Promise<Center> {
    return this.attendance.createCenter(user.tenantId, body);
  }

  @Patch('centers/:id')
  updateCenter(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateCenterRequest) body: z.infer<typeof UpdateCenterRequest>): Promise<Center> {
    return this.attendance.updateCenter(user.tenantId, id, body);
  }

  @Get('groups')
  listGroups(@CurrentUser() user: AuthUser): Promise<Group[]> {
    return this.attendance.listGroups(user.tenantId);
  }

  @Post('groups')
  createGroup(@CurrentUser() user: AuthUser, @ZBody(GroupRequest) body: GroupRequest): Promise<Group> {
    return this.attendance.createGroup(user.tenantId, body);
  }

  @Patch('groups/:id')
  updateGroup(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateGroupRequest) body: z.infer<typeof UpdateGroupRequest>): Promise<Group> {
    return this.attendance.updateGroup(user.tenantId, id, body);
  }

  @Post('attendance/scan')
  @HttpCode(200)
  scan(@CurrentUser() user: AuthUser, @ZBody(ScanAttendanceRequest) body: z.infer<typeof ScanAttendanceRequest>): Promise<ScanAttendanceResponse> {
    return this.attendance.scan(user.tenantId, body);
  }

  @Get('attendance')
  roster(@CurrentUser() user: AuthUser, @ZQuery(AttendanceQuery) q: z.infer<typeof AttendanceQuery>): Promise<AttendanceRosterRow[]> {
    return this.attendance.roster(user.tenantId, q.groupId, q.date);
  }

  @Put('attendance')
  async set(@CurrentUser() user: AuthUser, @ZBody(SetAttendanceRequest) body: SetAttendanceRequest): Promise<AttendanceRosterRow> {
    const { row, previous } = await this.attendance.setAttendance(user.tenantId, body);
    await this.audit.record({
      tenantId: user.tenantId, actorId: user.userId, action: previous === null ? 'attendance.set' : 'attendance.edit',
      targetType: 'student', targetId: body.studentId, meta: { groupId: body.groupId, date: body.date, previous, present: body.present },
    });
    return row;
  }
}
