import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const valid = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', PUBLIC_ORIGINS: 'http://localhost:3000' };

describe('validateEnv', () => {
  it('applies defaults and parses origins', () => {
    const env = validateEnv({ ...valid, PUBLIC_ORIGINS: 'http://localhost:3000/, https://frixel.example' });
    expect(env.PORT).toBe(4000);
    expect(env.PUBLIC_ORIGINS).toEqual(['http://localhost:3000', 'https://frixel.example']);
  });

  it('fails fast with variable NAMES but never VALUES', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://secret-user:secret-pass@h/db', PUBLIC_ORIGINS: 'x' })).toThrow(
      /DATABASE_URL/,
    );
    try {
      validateEnv({ DATABASE_URL: 'mysql://secret-user:secret-pass@h/db', PUBLIC_ORIGINS: 'x' });
    } catch (e) {
      expect(String(e)).not.toMatch(/secret-pass/);
    }
  });

  it('rejects an out-of-range port', () => {
    expect(() => validateEnv({ ...valid, PORT: '99999' })).toThrow(/PORT/);
  });
});
