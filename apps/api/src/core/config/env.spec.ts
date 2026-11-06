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
});
