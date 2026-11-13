import { createHash } from 'node:crypto';

const WINDOW_MS = 30 * 86_400_000;

/** floor(epoch / 30 days): one request per email (+ course) per 30-day bucket (ADR-0017 section 5, ADR-0023). */
export const windowBucket = (now: Date): number => Math.floor(now.getTime() / WINDOW_MS);

/** Salted SHA-256 of the client IP. Used ONLY for rate limiting; never reversible by us without the salt. */
export const hashIp = (ip: string, salt: string): string => createHash('sha256').update(`${salt}|${ip}`).digest('hex');
