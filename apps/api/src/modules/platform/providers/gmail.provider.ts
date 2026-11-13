import { Logger } from '@nestjs/common';
import { base64url, buildMime, MimeError } from '../domain/mime.js';
import { PROVIDER_TIMEOUT_MS, USER_AGENT, type EmailMessage, type EmailProvider, type FetchFn, type SendResult } from './types.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const QUOTA_REASONS = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'dailyLimitExceeded']);

export interface GmailCredentials {
  sender: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

/**
 * Gmail API over HTTPS, scope gmail.send only (ADR-0023). The refresh token is exchanged for an access token that
 * is cached until 60 s before it expires. Neither the token, the request URL's credentials nor any body is logged.
 */
export class GmailProvider implements EmailProvider {
  readonly name = 'gmail' as const;
  readonly configured = true;
  private readonly logger = new Logger('GmailProvider');
  private cached: { token: string; expiresAt: number } | null = null;

  constructor(
    private readonly credentials: GmailCredentials,
    private readonly fetchFn: FetchFn = globalThis.fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async send(message: EmailMessage): Promise<SendResult> {
    let raw: string;
    try {
      raw = base64url(buildMime({ fromName: message.fromName, fromAddress: this.credentials.sender, to: message.to, subject: message.subject, text: message.text, html: message.html }));
    } catch (error) {
      if (error instanceof MimeError) return { ok: false, retryable: false, code: 'invalid_message' };
      throw error;
    }
    const token = await this.accessToken();
    if (!token.ok) return token.result;

    let res: Response;
    try {
      res = await this.fetchFn(SEND_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token.value}`, 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
        body: JSON.stringify({ raw }),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
    } catch {
      return { ok: false, retryable: true, code: 'gmail_network' };
    }
    if (res.ok) return { ok: true };
    const status = res.status;
    if (status === 401) {
      this.cached = null;
      this.logger.error('gmail_auth_failed');
      return { ok: false, retryable: true, code: 'gmail_auth_failed' };
    }
    if (status === 429) return { ok: false, retryable: true, code: 'gmail_http_429', retryAfterMs: retryAfter(res) };
    if (status >= 500) return { ok: false, retryable: true, code: `gmail_http_${status}` };
    const reason = await errorReason(res);
    if (status === 403 && reason && QUOTA_REASONS.has(reason)) return { ok: false, retryable: true, code: `gmail_http_403:${reason}` };
    return { ok: false, retryable: false, code: reason ? `gmail_http_${status}:${reason}` : `gmail_http_${status}` };
  }

  private async accessToken(): Promise<{ ok: true; value: string } | { ok: false; result: SendResult }> {
    if (this.cached && this.cached.expiresAt - 60_000 > this.now()) return { ok: true, value: this.cached.token };
    let res: Response;
    try {
      res = await this.fetchFn(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
        body: new URLSearchParams({
          client_id: this.credentials.clientId,
          client_secret: this.credentials.clientSecret,
          refresh_token: this.credentials.refreshToken,
          grant_type: 'refresh_token',
        }),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
    } catch {
      return { ok: false, result: { ok: false, retryable: true, code: 'gmail_network' } };
    }
    if (!res.ok) {
      // 400 invalid_grant / 401: the refresh token was revoked or is wrong. Retried (an operator can fix it), logged loudly.
      if (res.status === 400 || res.status === 401) {
        this.logger.error('gmail_auth_failed');
        return { ok: false, result: { ok: false, retryable: true, code: 'gmail_auth_failed' } };
      }
      return { ok: false, result: { ok: false, retryable: res.status === 429 || res.status >= 500, code: `gmail_token_http_${res.status}` } };
    }
    const body = (await res.json().catch(() => null)) as { access_token?: unknown; expires_in?: unknown } | null;
    if (!body || typeof body.access_token !== 'string' || typeof body.expires_in !== 'number') {
      return { ok: false, result: { ok: false, retryable: true, code: 'gmail_token_malformed' } };
    }
    this.cached = { token: body.access_token, expiresAt: this.now() + body.expires_in * 1000 };
    return { ok: true, value: body.access_token };
  }
}

function retryAfter(res: Response): number | undefined {
  const seconds = Number(res.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) * 1000 : undefined;
}

/** The Google error reason string (a short identifier like `rateLimitExceeded`), or undefined. Nothing else is read. */
async function errorReason(res: Response): Promise<string | undefined> {
  const body = (await res.json().catch(() => null)) as { error?: { errors?: { reason?: unknown }[] } } | null;
  const reason = body?.error?.errors?.[0]?.reason;
  return typeof reason === 'string' && /^[A-Za-z]{3,40}$/.test(reason) ? reason : undefined;
}
