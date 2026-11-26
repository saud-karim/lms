import { z, ZodIssueCode, type ZodErrorMap } from 'zod';

/**
 * Arabic (Egyptian) per-field validation messages, shared by api and web.
 * Installed globally on import of @hessa/contracts; explicit messages on a schema still win.
 */
export const arabicErrorMap: ZodErrorMap = (issue, ctx) => {
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === 'undefined' || issue.received === 'null') return { message: 'الحقل ده مطلوب' };
      if (issue.expected === 'number' || issue.expected === 'integer') return { message: 'لازم يكون رقم' };
      return { message: 'قيمة غير صالحة' };
    case ZodIssueCode.too_small:
      if (issue.type === 'string') return { message: issue.minimum === 1 ? 'الحقل ده مطلوب' : `لازم ${issue.minimum} حروف على الأقل` };
      if (issue.type === 'array') return { message: `اختار ${issue.minimum} على الأقل` };
      if (issue.type === 'number') return { message: `أقل قيمة مسموحة ${issue.minimum}` };
      return { message: 'القيمة صغيرة جدًا' };
    case ZodIssueCode.too_big:
      if (issue.type === 'string') return { message: `أقصى عدد حروف ${issue.maximum}` };
      if (issue.type === 'array') return { message: `أقصى عدد ${issue.maximum}` };
      if (issue.type === 'number') return { message: `أكبر قيمة مسموحة ${issue.maximum}` };
      return { message: 'القيمة كبيرة جدًا' };
    case ZodIssueCode.invalid_string:
      if (issue.validation === 'regex') return { message: 'الصيغة غير صحيحة' };
      return { message: 'نص غير صالح' };
    case ZodIssueCode.invalid_enum_value:
      return { message: 'اختيار غير صالح' };
    case ZodIssueCode.not_multiple_of:
      return { message: 'لازم يكون رقم صحيح' };
    case ZodIssueCode.invalid_date:
      return { message: 'تاريخ غير صالح' };
    default:
      return { message: ctx.defaultError };
  }
};

z.setErrorMap(arabicErrorMap);

/** Field → first message, for showing per-field errors from a ZodError or an ApiError `details` (flatten()). */
export function fieldErrors(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const fe = (details as { fieldErrors?: Record<string, string[] | undefined> } | undefined)?.fieldErrors;
  if (fe) for (const [k, v] of Object.entries(fe)) if (v && v[0]) out[k] = v[0];
  return out;
}
