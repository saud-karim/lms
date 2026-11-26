import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { ApiError } from '@hessa/contracts';
import type { Response } from 'express';
import { DomainError } from './domain-error';

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 429: 'TOO_MANY_REQUESTS',
};

/** Every non-2xx response has the ApiError shape {code, message, details?}. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, body } = toApiError(exception);
    if (status >= 500) this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(status).json(body);
  }
}

export function toApiError(exception: unknown): { status: number; body: ApiError } {
  if (exception instanceof DomainError) {
    return { status: exception.status, body: { code: exception.code, message: exception.message, details: exception.details } };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const raw = exception.getResponse();
    const message = typeof raw === 'string' ? raw : String((raw as { message?: unknown }).message ?? exception.message);
    return { status, body: { code: CODE_BY_STATUS[status] ?? `HTTP_${status}`, message } };
  }
  return { status: 500, body: { code: 'INTERNAL', message: 'حدث خطأ غير متوقع' } };
}
