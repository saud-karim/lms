import { Injectable } from '@nestjs/common';

/** Injectable time source so domain rules (deadlines, processing) are testable. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
