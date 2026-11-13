import { Logger } from '@nestjs/common';
import type { EmailMessage, EmailProvider, SendMeta, SendResult, TelegramProvider } from './types.js';

/** EMAIL_PROVIDER=log: writes only the kind and the masked recipient. Used in development and tests. */
export class LogEmailProvider implements EmailProvider {
  readonly name = 'log' as const;
  readonly configured = true;
  private readonly logger = new Logger('LogEmailProvider');

  async send(_message: EmailMessage, meta: SendMeta): Promise<SendResult> {
    this.logger.log(`email kind=${meta.kind} to=${meta.recipientHint}`);
    return { ok: true };
  }
}

/** EMAIL_PROVIDER=none (the production default): nothing is enqueued, so send is never reached. */
export class NoEmailProvider implements EmailProvider {
  readonly name = 'none' as const;
  readonly configured = false;
  async send(): Promise<SendResult> {
    return { ok: false, retryable: false, code: 'email_not_configured' };
  }
}

export class NoTelegramProvider implements TelegramProvider {
  readonly name = 'none' as const;
  readonly configured = false;
  async send(): Promise<SendResult> {
    return { ok: false, retryable: false, code: 'telegram_not_configured' };
  }
}
