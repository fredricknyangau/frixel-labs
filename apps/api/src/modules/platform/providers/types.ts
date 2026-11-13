/** Provider boundary (ADR-0023). Nothing outside platform names Gmail or Telegram. */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Display name of the From header, set by the brand ("Frixel Labs" or "Frixel Academy"). */
  fromName: string;
}

/** What a provider may log: the kind and a masked recipient, never the message. */
export interface SendMeta {
  kind: string;
  recipientHint: string;
}

export type SendResult =
  | { ok: true }
  | {
      ok: false;
      retryable: boolean;
      /** Provider status and error code only, e.g. `gmail_http_429`. Never a body or an address. Max 300 chars. */
      code: string;
      retryAfterMs?: number;
    };

export interface EmailProvider {
  readonly name: 'gmail' | 'log' | 'none';
  /** False when nothing can be sent (EMAIL_PROVIDER=none): nothing is enqueued. */
  readonly configured: boolean;
  send(message: EmailMessage, meta: SendMeta): Promise<SendResult>;
}

export interface TelegramProvider {
  readonly name: 'telegram' | 'none';
  readonly configured: boolean;
  send(message: { text: string }, meta: SendMeta): Promise<SendResult>;
}

export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');
export const TELEGRAM_PROVIDER = Symbol('TELEGRAM_PROVIDER');

export const PROVIDER_TIMEOUT_MS = 10_000;
export const USER_AGENT = 'frixel-api';
export type FetchFn = typeof fetch;
