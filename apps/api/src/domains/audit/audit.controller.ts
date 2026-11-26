import { Controller, Get } from '@nestjs/common';
import { PageQuery } from '@hessa/contracts';
import type { z } from 'zod';
import type { AuthUser } from '../../shared/auth/auth-user';
import { CurrentUser, Roles } from '../../shared/auth/decorators';
import { Errors } from '../../shared/errors/domain-error';
import { ZQuery } from '../../shared/validation/zod';
import { AuditService } from './audit.service';

@Controller('audit')
@Roles('T')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** OWNER only: assistants cannot read the academy's audit trail. */
  @Get()
  list(@CurrentUser() user: AuthUser, @ZQuery(PageQuery) q: z.infer<typeof PageQuery>) {
    if (user.role !== 'OWNER') throw Errors.forbidden('سجل العمليات متاح لصاحب الأكاديمية فقط');
    return this.audit.list(user.tenantId, q.page, q.pageSize);
  }
}
