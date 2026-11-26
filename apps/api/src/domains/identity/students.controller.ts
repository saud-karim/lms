import { Controller, Delete, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CreateStudentRequest, CreateStudentResponse, LinkParentRequest, UpdateStudentRequest } from '@hessa/contracts';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { StudentAdminService } from './student-admin.service';
import { StudentOnboardingService } from './student-onboarding.service';

@Controller('students')
@Roles('T')
export class StudentsWriteController {
  constructor(private readonly onboarding: StudentOnboardingService, private readonly admin: StudentAdminService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @ZBody(CreateStudentRequest) body: CreateStudentRequest): Promise<CreateStudentResponse> {
    return this.onboarding.createStudent(user.tenantId, body);
  }

  @Patch(':id')
  @HttpCode(204)
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateStudentRequest) body: UpdateStudentRequest): Promise<void> {
    return this.admin.update(user.tenantId, id, body);
  }

  @Post(':id/deactivate')
  @HttpCode(204)
  deactivate(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.admin.setActive(user.tenantId, user.userId, id, false);
  }

  @Post(':id/reactivate')
  @HttpCode(204)
  reactivate(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.admin.setActive(user.tenantId, user.userId, id, true);
  }

  @Post(':id/parents')
  linkParent(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(LinkParentRequest) body: LinkParentRequest) {
    return this.admin.linkParent(user.tenantId, user.userId, id, body);
  }

  @Delete(':id/parents/:parentId')
  @HttpCode(204)
  unlinkParent(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('parentId') parentId: string): Promise<void> {
    return this.admin.unlinkParent(user.tenantId, user.userId, id, parentId);
  }
}
