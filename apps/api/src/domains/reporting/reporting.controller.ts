import { Controller, Get, Param } from '@nestjs/common';
import { Leaderboard, ParentWeekly, StudentHome, StudentProfile, StudentsQuery, TeacherDashboard } from '@hessa/contracts';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZQuery } from '../../shared/validation/zod';
import { ReportingService } from './reporting.service';
import { StudentRecordsService } from './student-records.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reporting: ReportingService) {}

  @Get('teacher-dashboard')
  @Roles('T')
  teacher(@CurrentUser() user: AuthUser): Promise<TeacherDashboard> {
    return this.reporting.teacherDashboard(user.tenantId);
  }

  @Get('student-home')
  @Roles('S')
  student(@CurrentUser() user: AuthUser): Promise<StudentHome> {
    return this.reporting.studentHome(user.tenantId, user.userId);
  }

  @Get('leaderboard')
  @Roles('S')
  leaderboard(@CurrentUser() user: AuthUser): Promise<Leaderboard> {
    return this.reporting.leaderboard(user.tenantId, user.userId);
  }

  @Get('parent-weekly/:childId')
  @Roles('P')
  parent(@CurrentUser() user: AuthUser, @Param('childId') childId: string): Promise<ParentWeekly> {
    return this.reporting.parentWeekly(user.tenantId, user.userId, childId);
  }
}

/** GET side of /students (read model). POST /students (onboarding) lives in identity. */
@Controller('students')
@Roles('T')
export class StudentsReadController {
  constructor(private readonly students: StudentRecordsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @ZQuery(StudentsQuery) query: StudentsQuery) {
    return this.students.list(user.tenantId, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<StudentProfile> {
    return this.students.profile(user.tenantId, id);
  }
}
