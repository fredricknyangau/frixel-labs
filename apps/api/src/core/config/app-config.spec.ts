import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { AppConfig } from './app-config.js';
import type { Env } from './env.js';

const configWith = (origins: string[]) =>
  new AppConfig({ get: (key: string) => (key === 'ALLOWED_ORIGINS' ? origins : undefined) } as unknown as ConfigService<Env, true>);

describe('AppConfig.cookieSecure', () => {
  it('is off only when every origin is localhost', () => {
    expect(configWith(['http://localhost:3000']).cookieSecure).toBe(false);
    expect(configWith(['http://127.0.0.1:3000']).cookieSecure).toBe(false);
    expect(configWith(['http://localhost:3000', 'http://academy.localhost:3000']).cookieSecure).toBe(false);
  });
  it('is on for any real origin (production default)', () => {
    expect(configWith(['https://frixel.example']).cookieSecure).toBe(true);
    expect(configWith(['http://localhost:3000', 'https://frixel.example']).cookieSecure).toBe(true);
  });
});
