import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Center, Group, ScanAttendanceRequest } from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { AttendanceService } from './attendance.service';

@Controller()
@Roles('T')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('centers')
  listCenters(@CurrentUser() user: AuthUser): Promise<Center[]> {
    return this.attendance.listCenters(user.tenantId);
  }

  @Get('groups')
  listGroups(@CurrentUser() user: AuthUser): Promise<Group[]> {
    return this.attendance.listGroups(user.tenantId);
  }

  @Post('attendance/scan')
  @HttpCode(200)
  scan(@CurrentUser() user: AuthUser, @ZBody(ScanAttendanceRequest) body: z.infer<typeof ScanAttendanceRequest>) {
    return this.attendance.scan(user.tenantId, body);
  }
}
