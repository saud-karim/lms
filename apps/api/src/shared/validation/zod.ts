import { Body, PipeTransform, Query } from '@nestjs/common';
import type { z, ZodTypeAny } from 'zod';
import { Errors } from '../errors/domain-error';

/** Validates and parses input with a contracts zod schema (defaults applied). */
export class ZodPipe<T extends ZodTypeAny> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) throw Errors.invalid('VALIDATION_ERROR', 'البيانات المرسلة غير صالحة', result.error.flatten());
    return result.data;
  }
}

/** `@ZBody(Schema)` / `@ZQuery(Schema)` — the API's validation decorators. */
export const ZBody = <T extends ZodTypeAny>(schema: T) => Body(new ZodPipe(schema));
export const ZQuery = <T extends ZodTypeAny>(schema: T) => Query(new ZodPipe(schema));
