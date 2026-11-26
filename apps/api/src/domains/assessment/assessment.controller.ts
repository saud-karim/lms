import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { AttemptResult, CreateExamRequest, ExamSummary, SubmitAttemptRequest } from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { ZBody } from '../../shared/validation/zod';
import { AssessmentService } from './assessment.service';

@Controller()
export class AssessmentController {
  constructor(private readonly assessment: AssessmentService) {}

  @Get('exams')
  @Roles('T', 'S')
  listExams(@CurrentUser() user: AuthUser): Promise<ExamSummary[]> {
    return this.assessment.listExams(user);
  }

  @Post('exams')
  @Roles('T')
  createExam(@CurrentUser() user: AuthUser, @ZBody(CreateExamRequest) body: z.infer<typeof CreateExamRequest>): Promise<ExamSummary> {
    return this.assessment.createExam(user.tenantId, body);
  }

  @Get('questions')
  @Roles('T')
  questionBank(@CurrentUser() user: AuthUser) {
    return this.assessment.questionBank(user.tenantId);
  }

  @Get('exams/:id/results')
  @Roles('T')
  results(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.assessment.results(user.tenantId, id);
  }

  @Post('exams/:id/attempts')
  @Roles('S')
  startAttempt(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.assessment.startAttempt(user.tenantId, user.userId, id);
  }

  @Post('attempts/:id/submit')
  @HttpCode(200)
  @Roles('S')
  submit(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(SubmitAttemptRequest) body: z.infer<typeof SubmitAttemptRequest>): Promise<AttemptResult> {
    return this.assessment.submitAttempt(user.tenantId, user.userId, id, body);
  }
}
