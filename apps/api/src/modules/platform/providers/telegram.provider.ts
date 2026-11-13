import { PROVIDER_TIMEOUT_MS, USER_AGENT, type FetchFn, type SendResult, type TelegramProvider } from './types.js';

/**
 * Telegram Bot API (ADR-0023). The bot token is part of the URL, so the URL is never logged or put in an error.
 * Messages are HTML parse_mode: callers pass already-escaped text (see templates/telegram.ts).
 */
export class TelegramBotProvider implements TelegramProvider {
  readonly name = 'telegram' as const;
  readonly configured = true;

  constructor(
    private readonly botToken: string,
    private readonly chatId: string,
    private readonly fetchFn: FetchFn = globalThis.fetch,
  ) {}

  async send(message: { text: string }): Promise<SendResult> {
    let res: Response;
    try {
      res = await this.fetchFn(`https://api.telegram.org/bot${this.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
        body: JSON.stringify({ chat_id: this.chatId, text: message.text, parse_mode: 'HTML', disable_web_page_preview: true }),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
    } catch {
      return { ok: false, retryable: true, code: 'telegram_network' };
    }
    if (res.ok) return { ok: true };
    if (res.status === 429) {
      const body = (await res.json().catch(() => null)) as { parameters?: { retry_after?: unknown } } | null;
      const seconds = Number(body?.parameters?.retry_after);
      return { ok: false, retryable: true, code: 'telegram_http_429', retryAfterMs: Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) * 1000 : undefined };
    }
    return { ok: false, retryable: res.status >= 500, code: `telegram_http_${res.status}` };
  }
}
