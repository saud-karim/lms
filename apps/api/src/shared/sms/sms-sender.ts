import { Injectable, Logger } from '@nestjs/common';

/** Port: outbound SMS. Adapters: ConsoleSmsSender (dev). A real provider plugs in via SMS_PROVIDER. */
export abstract class SmsSender {
  abstract send(phone: string, text: string): Promise<void>;
}

/** Dev adapter: writes the message to the API log instead of sending it. Never use in production. */
@Injectable()
export class ConsoleSmsSender extends SmsSender {
  private readonly logger = new Logger('ConsoleSms');

  async send(phone: string, text: string): Promise<void> {
    // Production logs must never carry OTPs/passwords or full phone numbers.
    if (process.env.NODE_ENV === 'production') this.logger.warn(`SMS not delivered (console adapter) to ${maskPhone(phone)}: [redacted]`);
    else this.logger.log(`to ${phone}: ${text}`);
  }
}

export function smsSenderFactory(): SmsSender {
  const provider = (process.env.SMS_PROVIDER ?? 'console').toLowerCase();
  if (provider !== 'console') throw new Error(`SMS_PROVIDER "${provider}" is not implemented yet`);
  if (process.env.NODE_ENV === 'production') new Logger('ConsoleSms').warn('SMS_PROVIDER=console in production: OTP codes are only logged');
  return new ConsoleSmsSender();
}

/** 01012345678 → 010*****678 */
export function maskPhone(phone: string): string {
  return phone.length <= 6 ? '***' : phone.slice(0, 3) + '*'.repeat(phone.length - 6) + phone.slice(-3);
}
