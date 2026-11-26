import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Res } from '@nestjs/common';
import {
  AttemptResult, CreateExamRequest, ExamDetail, ExamSummary, ListQuery, QuestionRequest, SubmitAttemptRequest, UpdateExamRequest,
} from '@hessa/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { sendList } from '../../shared/list';
import { ZBody, ZQuery } from '../../shared/validation/zod';
import { AuditService } from '../audit/audit.service';
import { AssessmentService } from './assessment.service';

@Controller()
export class AssessmentController {
  constructor(private readonly assessment: AssessmentService, private readonly audit: AuditService) {}

  @Get('exams')
  @Roles('T', 'S')
  async listExams(@CurrentUser() user: AuthUser, @ZQuery(ListQuery) q: ListQuery, @Res({ passthrough: true }) res: Response): Promise<ExamSummary[]> {
    return sendList(res, await this.assessment.listExams(user), q);
  }

  @Post('exams')
  @Roles('T')
  createExam(@CurrentUser() user: AuthUser, @ZBody(CreateExamRequest) body: z.infer<typeof CreateExamRequest>): Promise<ExamSummary> {
    return this.assessment.createExam(user.tenantId, body);
  }

  @Get('exams/:id')
  @Roles('T')
  getExam(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<ExamDetail> {
    return this.assessment.examDetail(user.tenantId, id);
  }

  @Patch('exams/:id')
  @Roles('T')
  async updateExam(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(UpdateExamRequest) body: UpdateExamRequest): Promise<ExamSummary> {
    const { summary, changed } = await this.assessment.updateExam(user.tenantId, id, body);
    if (changed.length) await this.audit.record({ tenantId: user.tenantId, actorId: user.userId, action: 'exam.edit', targetType: 'exam', targetId: id, meta: { changed } });
    return summary;
  }

  @Post('exams/:id/publish')
  @HttpCode(200)
  @Roles('T')
  async publishExam(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<ExamSummary> {
    const summary = await this.assessment.publishExam(user.tenantId, id);
    await this.audit.record({ tenantId: user.tenantId, actorId: user.userId, action: 'exam.publish', targetType: 'exam', targetId: id, meta: { title: summary.title } });
    return summary;
  }

  @Get('questions')
  @Roles('T')
  async questionBank(@CurrentUser() user: AuthUser, @ZQuery(ListQuery) q: ListQuery, @Res({ passthrough: true }) res: Response) {
    return sendList(res, await this.assessment.questionBank(user.tenantId), q);
  }

  @Post('questions')
  @Roles('T')
  createQuestion(@CurrentUser() user: AuthUser, @ZBody(QuestionRequest) body: QuestionRequest) {
    return this.assessment.createQuestion(user.tenantId, body);
  }

  @Patch('questions/:id')
  @Roles('T')
  updateQuestion(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZBody(QuestionRequest) body: QuestionRequest) {
    return this.assessment.updateQuestion(user.tenantId, id, body);
  }

  @Delete('questions/:id')
  @HttpCode(204)
  @Roles('T')
  deleteQuestion(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.assessment.deleteQuestion(user.tenantId, id);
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
