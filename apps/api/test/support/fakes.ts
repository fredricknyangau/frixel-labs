import type { EmailMessage, EmailProvider, SendMeta, SendResult, TelegramProvider } from '../../src/modules/platform/index.js';

/** Records every call and answers from a queue (default: sent). Nothing in tests reaches Gmail or Telegram. */
abstract class Recorder<M> {
  configured = true;
  readonly calls: { message: M; meta: SendMeta }[] = [];
  /** Answers consumed one per call; when empty the call succeeds. */
  results: SendResult[] = [];
  protected record(message: M, meta: SendMeta): SendResult {
    this.calls.push({ message, meta });
    return this.results.shift() ?? { ok: true };
  }
  reset(): void {
    this.calls.length = 0;
    this.results = [];
    this.configured = true;
  }
}

export class FakeEmailProvider extends Recorder<EmailMessage> implements EmailProvider {
  readonly name = 'log' as const;
  async send(message: EmailMessage, meta: SendMeta): Promise<SendResult> {
    return this.record(message, meta);
  }
}

export class FakeTelegramProvider extends Recorder<{ text: string }> implements TelegramProvider {
  readonly name = 'telegram' as const;
  async send(message: { text: string }, meta: SendMeta): Promise<SendResult> {
    return this.record(message, meta);
  }
}
