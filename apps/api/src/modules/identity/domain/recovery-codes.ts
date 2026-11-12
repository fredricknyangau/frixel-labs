/** Single-use MFA recovery codes (ADR-0019): 80 random bits, shown once, stored only as SHA-256. */
import { randomBytes } from 'node:crypto';
import { hashToken } from './token.js';

export const RECOVERY_CODE_COUNT = 10;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no 0/O/1/I

/** Format `ABCD-EFGH-JKLM-NPQR` (16 symbols x 5 bits = 80 bits). */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(16);
  let out = '';
  for (let i = 0; i < 16; i++) {
    if (i > 0 && i % 4 === 0) out += '-';
    out += ALPHABET[bytes[i]! & 31];
  }
  return out;
}

export function normaliseRecoveryCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

export function looksLikeRecoveryCode(input: unknown): input is string {
  return typeof input === 'string' && normaliseRecoveryCode(input).length === 16 && /^[A-Z2-9]+$/.test(normaliseRecoveryCode(input));
}

export function hashRecoveryCode(input: string): string {
  return hashToken(normaliseRecoveryCode(input));
}
