/** A business-rule failure with a stable machine code; rendered as ApiError by the global filter. */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const Errors = {
  notFound: (what = 'العنصر') => new DomainError('NOT_FOUND', `${what} غير موجود`, 404),
  forbidden: (message = 'غير مسموح') => new DomainError('FORBIDDEN', message, 403),
  unauthorized: (code = 'UNAUTHORIZED', message = 'يلزم تسجيل الدخول') => new DomainError(code, message, 401),
  conflict: (code: string, message: string) => new DomainError(code, message, 409),
  invalid: (code: string, message: string, details?: unknown) => new DomainError(code, message, 400, details),
};
