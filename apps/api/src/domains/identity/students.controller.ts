import { Controller, Post } from '@nestjs/common';
import { CreateStudentRequest, StudentRow } from '@hessa/contracts';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { StudentOnboardingService } from './student-onboarding.service';

@Controller('students')
@Roles('T')
export class StudentsWriteController {
  constructor(private readonly onboarding: StudentOnboardingService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @ZBody(CreateStudentRequest) body: CreateStudentRequest): Promise<StudentRow> {
    return this.onboarding.createStudent(user.tenantId, body);
  }
}
