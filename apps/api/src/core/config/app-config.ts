import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.js';

/**
 * Typed, read-only view of the validated environment plus a few derived values.
 *
 * WHY a wrapper instead of injecting ConfigService everywhere: one place to see
 * every setting the app understands, full type safety (no `get('TYPO')`), and
 * derived rules (like "is the cookie Secure?") live in exactly one spot.
 */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv() { return this.config.get('NODE_ENV', { infer: true }); }
  get isProduction() { return this.nodeEnv === 'production'; }
  get isTest() { return this.nodeEnv === 'test'; }
  get host() { return this.config.get('HOST', { infer: true }); }
  get port() { return this.config.get('PORT', { infer: true }); }
  get logLevel() { return this.config.get('LOG_LEVEL', { infer: true }); }
  get databaseUrl() { return this.config.get('DATABASE_URL', { infer: true }); }
  get allowedOrigins(): string[] { return this.config.get('ALLOWED_ORIGINS', { infer: true }); }
  get inviteBaseUrl(): string { return this.config.get('INVITE_BASE_URL', { infer: true }) ?? this.allowedOrigins[0]!; }
  get accessRequestIpSalt(): string { return this.config.get('ACCESS_REQUEST_IP_SALT', { infer: true }) ?? 'frixel-academy-dev-ip-salt'; }
  get trustProxyHops() { return this.config.get('TRUST_PROXY_HOPS', { infer: true }); }
  get authThrottleLimit() { return this.config.get('AUTH_THROTTLE_LIMIT', { infer: true }); }
  get productAcademyHealthUrl(): string { return this.config.get('PRODUCT_ACADEMY_HEALTH_URL', { infer: true }) ?? `http://127.0.0.1:${this.port}/api/v1/health`; }
  get productSiteHealthUrl(): string | undefined { return this.config.get('PRODUCT_SITE_HEALTH_URL', { infer: true }); }
  /** Null when MFA_ENCRYPTION_KEY is unset (staff MFA unavailable). */
  get mfaEncryptionKey(): Buffer | null {
    const value = this.config.get('MFA_ENCRYPTION_KEY', { infer: true });
    return value ? Buffer.from(value, 'base64') : null;
  }
  /** ADR-0023. Defaults: `log` outside production, `none` in production. */
  get emailProvider(): 'gmail' | 'log' | 'none' {
    return this.config.get('EMAIL_PROVIDER', { infer: true }) ?? (this.isProduction ? 'none' : 'log');
  }
  get gmailSender(): string | undefined { return this.config.get('GMAIL_SENDER', { infer: true }); }
  get gmailClientId(): string | undefined { return this.config.get('GMAIL_CLIENT_ID', { infer: true }); }
  get gmailClientSecret(): string | undefined { return this.config.get('GMAIL_CLIENT_SECRET', { infer: true }); }
  get gmailRefreshToken(): string | undefined { return this.config.get('GMAIL_REFRESH_TOKEN', { infer: true }); }
  get telegramBotToken(): string | undefined { return this.config.get('TELEGRAM_BOT_TOKEN', { infer: true }); }
  get telegramChatId(): string | undefined { return this.config.get('TELEGRAM_CHAT_ID', { infer: true }); }
  get adminUrl(): string | undefined { return this.config.get('ACADEMY_ADMIN_URL', { infer: true })?.replace(/\/$/, ''); }
  get sessionCookieName() { return this.config.get('SESSION_COOKIE_NAME', { infer: true }); }

  /**
   * Cookies are `Secure` unless EVERY allowed origin is a localhost origin (localhost, 127.0.0.1, *.localhost).
   * Browsers refuse to store Secure cookies from plain http, except on localhost,
   * so this keeps local development working without weakening production.
   */
  get cookieSecure(): boolean {
    return !this.allowedOrigins.every((origin) => {
      const host = new URL(origin).hostname;
      return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost'); // academy.localhost in dev
    });
  }
}
