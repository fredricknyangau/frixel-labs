import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, parseEncryptionKey } from './mfa-crypto.js';
import { hasPermissions, isStaff, permissionsFor, PERMISSIONS } from './permissions.js';
import { generateRecoveryCode, hashRecoveryCode, looksLikeRecoveryCode, normaliseRecoveryCode } from './recovery-codes.js';
import {
  isStepUpFresh,
  newSessionTimes,
  shouldTouch,
  slidingExpiry,
  STAFF_ABSOLUTE_HOURS,
  STAFF_IDLE_MINUTES,
} from './session-policy.js';
import { base32Decode, base32Encode, hotp, matchTotpStep, otpauthUri, timeStep, totpAt } from './totp.js';

// RFC 6238 appendix B: SHA-1 secret is ASCII "12345678901234567890". The RFC lists
// 8-digit codes; the 6-digit code is the last six digits of the same value.
const RFC_SECRET = Buffer.from('12345678901234567890');
const at = (seconds: number) => new Date(seconds * 1000);

describe('TOTP (RFC 6238)', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130'],
  ])('matches the RFC test vector at t=%i', (seconds, code) => {
    expect(totpAt(RFC_SECRET, at(seconds))).toBe(code);
  });

  it('matches RFC 4226 HOTP vectors', () => {
    expect(hotp(RFC_SECRET, 0)).toBe('755224');
    expect(hotp(RFC_SECRET, 1)).toBe('287082');
  });

  it('accepts the current step and one step of skew, not two', () => {
    const now = at(1111111111);
    const step = timeStep(now);
    expect(matchTotpStep(RFC_SECRET, hotp(RFC_SECRET, step), now)).toBe(step);
    expect(matchTotpStep(RFC_SECRET, hotp(RFC_SECRET, step - 1), now)).toBe(step - 1);
    expect(matchTotpStep(RFC_SECRET, hotp(RFC_SECRET, step + 1), now)).toBe(step + 1);
    expect(matchTotpStep(RFC_SECRET, hotp(RFC_SECRET, step - 2), now)).toBeNull();
  });

  it('rejects malformed codes without throwing', () => {
    for (const bad of ['', '12345', '1234567', 'abcdef', '12 345']) expect(matchTotpStep(RFC_SECRET, bad, at(59))).toBeNull();
  });

  it('round-trips base32 and builds a provisioning URI without leaking anything else', () => {
    expect(base32Decode(base32Encode(RFC_SECRET)).equals(RFC_SECRET)).toBe(true);
    expect(base32Encode(RFC_SECRET)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    const uri = otpauthUri({ secret: RFC_SECRET, accountName: 'a@example.com', issuer: 'Frixel Admin' });
    expect(uri.startsWith('otpauth://totp/Frixel%20Admin%3Aa%40example.com?')).toBe(true);
    expect(uri).toContain('secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  });
});

describe('MFA secret encryption', () => {
  const key = parseEncryptionKey(Buffer.alloc(32, 7).toString('base64'));
  it('round-trips and never stores the plaintext', () => {
    const stored = encryptSecret(RFC_SECRET, key);
    expect(stored.startsWith('v1:')).toBe(true);
    expect(stored).not.toContain(RFC_SECRET.toString('base64'));
    expect(decryptSecret(stored, key).equals(RFC_SECRET)).toBe(true);
  });
  it('uses a fresh IV each time', () => {
    expect(encryptSecret(RFC_SECRET, key)).not.toBe(encryptSecret(RFC_SECRET, key));
  });
  it('fails on tampering or the wrong key', () => {
    const stored = encryptSecret(RFC_SECRET, key);
    const parts = stored.split(':');
    parts[3] = Buffer.from('tampered-ciphertext').toString('base64');
    expect(() => decryptSecret(parts.join(':'), key)).toThrow();
    expect(() => decryptSecret(stored, parseEncryptionKey(Buffer.alloc(32, 9).toString('base64')))).toThrow();
  });
  it('rejects a key that is not 32 bytes', () => {
    expect(() => parseEncryptionKey(Buffer.alloc(16).toString('base64'))).toThrow();
  });
});

describe('recovery codes', () => {
  it('has the expected shape, entropy source and hashing', () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
    expect(looksLikeRecoveryCode(code)).toBe(true);
    expect(hashRecoveryCode(code)).toBe(hashRecoveryCode(code.toLowerCase().replace(/-/g, ' ')));
    expect(hashRecoveryCode(code)).not.toContain(normaliseRecoveryCode(code));
    expect(new Set(Array.from({ length: 50 }, generateRecoveryCode)).size).toBe(50);
  });
});

describe('permissions (ADR-0019)', () => {
  it('learner holds nothing; instructor is limited; admin holds everything', () => {
    expect(permissionsFor(['learner'])).toEqual([]);
    expect(permissionsFor(['admin']).sort()).toEqual([...PERMISSIONS].sort());
    const instructor = permissionsFor(['instructor']);
    expect(instructor).toContain('academy.submissions:review');
    expect(instructor).not.toContain('academy.requests:decide');
    expect(instructor).not.toContain('academy.access:write');
    expect(instructor).not.toContain('identity.staff:write');
    expect(instructor).not.toContain('platform.audit:read');
  });
  it('academy.catalogue:read is held by admin and instructor, not learners (ADR-0022)', () => {
    expect(permissionsFor(['admin'])).toContain('academy.catalogue:read');
    expect(permissionsFor(['instructor'])).toContain('academy.catalogue:read');
    expect(permissionsFor(['learner'])).not.toContain('academy.catalogue:read');
  });
  it('academy.insights:read is held by admin and instructor, not learners (ADR-0022)', () => {
    expect(permissionsFor(['admin'])).toContain('academy.insights:read');
    expect(permissionsFor(['instructor'])).toContain('academy.insights:read');
    expect(permissionsFor(['learner'])).not.toContain('academy.insights:read');
  });
  it('feedback and portfolio permissions are admin-only (ADR-0022)', () => {
    for (const permission of ['academy.feedback:read', 'academy.feedback:triage', 'academy.portfolios:read', 'academy.portfolios:moderate'] as const) {
      expect(permissionsFor(['admin'])).toContain(permission);
      expect(permissionsFor(['instructor'])).not.toContain(permission);
      expect(permissionsFor(['learner'])).not.toContain(permission);
    }
  });
  it('messages and website-leads permissions are admin-only (ADR-0023)', () => {
    for (const permission of ['platform.messages:read', 'platform.messages:write', 'site.leads:read', 'site.leads:write'] as const) {
      expect(permissionsFor(['admin'])).toContain(permission);
      expect(permissionsFor(['instructor'])).not.toContain(permission);
      expect(permissionsFor(['learner'])).not.toContain(permission);
    }
  });
  it('export, people and data-rights permissions are admin-only (ADR-0022)', () => {
    for (const permission of ['academy.requests:export', 'platform.people:read', 'platform.dsar:write'] as const) {
      expect(permissionsFor(['admin'])).toContain(permission);
      expect(permissionsFor(['instructor'])).not.toContain(permission);
      expect(permissionsFor(['learner'])).not.toContain(permission);
    }
  });
  it('academy.pii:reveal is admin-only (ADR-0021)', () => {
    expect(permissionsFor(['admin'])).toContain('academy.pii:reveal');
    expect(permissionsFor(['instructor'])).not.toContain('academy.pii:reveal');
    expect(permissionsFor(['learner'])).not.toContain('academy.pii:reveal');
  });
  it('requires every listed permission', () => {
    expect(hasPermissions(['instructor'], ['academy.submissions:review'])).toBe(true);
    expect(hasPermissions(['instructor'], ['academy.submissions:review', 'academy.access:write'])).toBe(false);
    expect(hasPermissions(['learner'], ['academy.learners:read'])).toBe(false);
  });
  it('identifies staff', () => {
    expect(isStaff(['learner'])).toBe(false);
    expect(isStaff(['learner', 'instructor'])).toBe(true);
    expect(isStaff(['admin'])).toBe(true);
  });
});

describe('staff session policy', () => {
  const now = new Date('2026-11-08T10:00:00Z');
  it('staff: 30 min idle, 12 h absolute; learner defaults unchanged', () => {
    const staff = newSessionTimes(now, true);
    expect(staff.expiresAt.getTime() - now.getTime()).toBe(STAFF_IDLE_MINUTES * 60_000);
    expect(staff.absoluteExpiresAt.getTime() - now.getTime()).toBe(STAFF_ABSOLUTE_HOURS * 3_600_000);
    const learner = newSessionTimes(now);
    expect(learner.absoluteExpiresAt.getTime() - now.getTime()).toBe(30 * 86_400_000);
    expect(learner.expiresAt.getTime() - now.getTime()).toBe(14 * 86_400_000);
  });
  it('sliding never passes the absolute limit', () => {
    const absolute = new Date(now.getTime() + 10 * 60_000);
    expect(slidingExpiry(now, absolute, true)).toEqual(absolute);
  });
  it('staff sessions are touched sooner', () => {
    const seen = new Date(now.getTime() - 90_000);
    expect(shouldTouch(seen, now, true)).toBe(true);
    expect(shouldTouch(seen, now)).toBe(false);
  });
  it('step-up is fresh for 10 minutes only', () => {
    expect(isStepUpFresh(null, now)).toBe(false);
    expect(isStepUpFresh(new Date(now.getTime() - 9 * 60_000), now)).toBe(true);
    expect(isStepUpFresh(new Date(now.getTime() - 11 * 60_000), now)).toBe(false);
  });
});
