import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const valid = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', ALLOWED_ORIGINS: 'http://localhost:3000' };

describe('validateEnv', () => {
  it('applies defaults and parses origins', () => {
    const env = validateEnv({ ...valid, ALLOWED_ORIGINS: 'http://localhost:3000/, https://frixel.example' });
    expect(env.PORT).toBe(4000);
    expect(env.ALLOWED_ORIGINS).toEqual(['http://localhost:3000', 'https://frixel.example']);
  });

  it('fails fast with variable NAMES but never VALUES', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://secret-user:secret-pass@h/db', ALLOWED_ORIGINS: 'x' })).toThrow(
      /DATABASE_URL/,
    );
    try {
      validateEnv({ DATABASE_URL: 'mysql://secret-user:secret-pass@h/db', ALLOWED_ORIGINS: 'x' });
    } catch (e) {
      expect(String(e)).not.toMatch(/secret-pass/);
    }
  });

  it('accepts the old PUBLIC_ORIGINS name as a fallback', () => {
    expect(validateEnv({ DATABASE_URL: valid.DATABASE_URL, PUBLIC_ORIGINS: 'http://a.example' }).ALLOWED_ORIGINS).toEqual(['http://a.example']);
  });

  it('rejects an out-of-range port', () => {
    expect(() => validateEnv({ ...valid, PORT: '99999' })).toThrow(/PORT/);
  });

  it('email and Telegram variables are optional; blank lines count as unset', () => {
    const env = validateEnv({ ...valid, EMAIL_PROVIDER: '', GMAIL_SENDER: '  ', TELEGRAM_BOT_TOKEN: '' });
    expect(env.EMAIL_PROVIDER).toBeUndefined();
    expect(env.GMAIL_SENDER).toBeUndefined();
    expect(env.TELEGRAM_BOT_TOKEN).toBeUndefined();
  });

  it('EMAIL_PROVIDER=gmail without all four Gmail variables fails naming them, never their values', () => {
    const raw = { ...valid, EMAIL_PROVIDER: 'gmail', GMAIL_SENDER: 'frixel@example.com', GMAIL_CLIENT_SECRET: 'super-secret-value' };
    let message = '';
    try {
      validateEnv(raw);
    } catch (e) {
      message = String(e);
    }
    expect(message).toMatch(/GMAIL_CLIENT_ID/);
    expect(message).toMatch(/GMAIL_REFRESH_TOKEN/);
    expect(message).not.toMatch(/GMAIL_SENDER|GMAIL_CLIENT_SECRET/);
    expect(message).not.toMatch(/super-secret-value/);
  });

  it('EMAIL_PROVIDER=gmail passes with all four', () => {
    expect(() => validateEnv({ ...valid, EMAIL_PROVIDER: 'gmail', GMAIL_SENDER: 'frixel@example.com', GMAIL_CLIENT_ID: 'id', GMAIL_CLIENT_SECRET: 's', GMAIL_REFRESH_TOKEN: 't' })).not.toThrow();
  });

  it('rejects an unknown EMAIL_PROVIDER', () => {
    expect(() => validateEnv({ ...valid, EMAIL_PROVIDER: 'smtp' })).toThrow(/EMAIL_PROVIDER/);
  });
});
