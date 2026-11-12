import { describe, expect, it } from 'vitest';
import { ACTION_PATTERN, REDACTED, redact } from './redact.js';

describe('redact', () => {
  it('removes credential-like keys at any depth, case-insensitively', () => {
    const out = redact({
      email: 'a@example.com',
      inviteToken: 'raw-token',
      nested: { Password: 'x', list: [{ totpSecret: 's', status: 'ok' }] },
      session_token_hash: 'h',
      recoveryCodes: ['AAAA'],
      api_key: 'k',
    }) as Record<string, unknown>;
    expect(JSON.stringify(out)).not.toMatch(/raw-token|"x"|"s"|"h"|AAAA|"k"/);
    expect(out.email).toBe('a@example.com');
    expect(out.inviteToken).toBe(REDACTED);
    expect((out.nested as { list: { status: string }[] }).list[0]!.status).toBe('ok');
  });
  it('keeps harmless values, drops undefined, formats dates, truncates huge strings, caps depth', () => {
    expect(redact({ a: 1, b: undefined, c: new Date('2026-11-08T00:00:00Z') })).toEqual({ a: 1, c: '2026-11-08T00:00:00.000Z' });
    expect((redact('x'.repeat(2000)) as string).length).toBeLessThan(600);
    let deep: Record<string, unknown> = { leaf: 'secret-ish' };
    for (let i = 0; i < 10; i++) deep = { n: deep };
    expect(JSON.stringify(redact(deep))).toContain(REDACTED);
  });
  it('validates action names like the database CHECK', () => {
    for (const ok of ['academy.request.approved', 'identity.mfa.enrolled']) expect(ACTION_PATTERN.test(ok)).toBe(true);
    for (const bad of ['approved', 'Academy.request', 'a.b.c.d.e', 'a..b', 'a.b-c']) expect(ACTION_PATTERN.test(bad)).toBe(false);
  });
});
