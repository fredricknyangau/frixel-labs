import { z } from 'zod';

/**
 * Environment variables, validated ONCE at startup with Zod.
 *
 * WHY Zod here: environment variables are untrusted strings. Parsing them at
 * the edge gives the rest of the app typed, validated values, and a bad
 * deployment fails fast with a readable message instead of failing mysteriously
 * at the first request that touches the missing value.
 */
const csvOfOrigins = z
  .string()
  .min(1)
  .transform((value) => value.split(',').map((origin) => origin.trim().replace(/\/$/, '')))
  .pipe(z.array(z.url()).min(1));

/** An empty line in .env counts as unset. */
const blankIsUnset = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : typeof v === 'string' ? v.trim() : v);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((v) => v.startsWith('postgresql://') || v.startsWith('postgres://'), {
      message: 'must be a postgresql:// URL',
    }),
  /** Browser origins allowed to make state-changing requests (CSRF allow-list, ADR-0015/0016): the company site AND the Academy host. */
  ALLOWED_ORIGINS: csvOfOrigins,
  /** Origin used to build invite links printed by the CLI. Defaults to the first allowed origin. */
  INVITE_BASE_URL: z.url().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  AUTH_THROTTLE_LIMIT: z.coerce.number().int().min(1).max(10_000).default(20),
  /** Salt for the SHA-256 of client IPs in access requests (rate limiting only, ADR-0017). Set a long random value in production. */
  ACCESS_REQUEST_IP_SALT: z.string().min(16).optional(),
  /**
   * 32 random bytes, base64: encrypts staff TOTP secrets at rest (ADR-0019). Optional so the
   * learner app runs without it; staff MFA endpoints answer 503 until it is set. Generate with
   * `openssl rand -base64 32`. NEVER commit it; losing it means staff re-enrol.
   */
  MFA_ENCRYPTION_KEY: z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? undefined : v.trim())) // empty line in .env == unset
    .refine((v) => v === undefined || Buffer.from(v, 'base64').length === 32, {
      message: 'must be 32 random bytes, base64-encoded',
    }),
  /**
   * Health URLs the admin products page pings (GET, 3 s timeout, no redirects). Operator configuration only,
   * never request input. Unset => that product shows "not configured". The Academy default is this API itself.
   */
  PRODUCT_ACADEMY_HEALTH_URL: z.url().optional(),
  PRODUCT_SITE_HEALTH_URL: z.url().optional(),
  /** Outbound email (ADR-0023). `log` writes only kind and masked recipient. Default: `log` outside production, `none` in production. */
  EMAIL_PROVIDER: z.preprocess(blankIsUnset, z.enum(['gmail', 'log', 'none']).optional()),
  /** The From address (the Frixel Gmail). Display name comes from the message brand. */
  GMAIL_SENDER: z.preprocess(blankIsUnset, z.email().optional()),
  GMAIL_CLIENT_ID: z.preprocess(blankIsUnset, z.string().min(1).optional()),
  GMAIL_CLIENT_SECRET: z.preprocess(blankIsUnset, z.string().min(1).optional()),
  GMAIL_REFRESH_TOKEN: z.preprocess(blankIsUnset, z.string().min(1).optional()),
  /** Staff alerts. Both unset => Telegram messages are not enqueued. */
  TELEGRAM_BOT_TOKEN: z.preprocess(blankIsUnset, z.string().min(1).optional()),
  TELEGRAM_CHAT_ID: z.preprocess(blankIsUnset, z.string().min(1).optional()),
  /** Admin origin used for links in Telegram alerts. */
  ACADEMY_ADMIN_URL: z.preprocess(blankIsUnset, z.url().optional()),
  SESSION_COOKIE_NAME: z.string().regex(/^[A-Za-z0-9_-]+$/).default('frixel_session'),
}).superRefine((env, ctx) => {
  if (env.EMAIL_PROVIDER !== 'gmail') return;
  // Names only, never values.
  for (const name of ['GMAIL_SENDER', 'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN'] as const) {
    if (!env[name]) ctx.addIssue({ code: 'custom', path: [name], message: 'is required when EMAIL_PROVIDER=gmail' });
  }
});

export type Env = z.infer<typeof envSchema>;

/** Used as ConfigModule's `validate` hook. Throws a single readable error. */
export function validateEnv(raw: Record<string, unknown>): Env {
  // PUBLIC_ORIGINS is the old name of ALLOWED_ORIGINS; accepted as a fallback.
  const parsed = envSchema.safeParse({ ...raw, ALLOWED_ORIGINS: raw.ALLOWED_ORIGINS ?? raw.PUBLIC_ORIGINS });
  if (!parsed.success) {
    // Only variable NAMES and messages are printed, never values (they may be secrets).
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return parsed.data;
}
