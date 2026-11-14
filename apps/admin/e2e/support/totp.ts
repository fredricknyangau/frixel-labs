import { createHmac } from "node:crypto";

/** RFC 6238 SHA-1 / 6 digits / 30 s, for tests only (mirrors the API's implementation independently). */
export function totp(base32Secret: string, offsetSteps = 0, now = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of base32Secret.replace(/=+$/, "").toUpperCase()) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  const counter = Math.floor(now / 1000 / 30) + offsetSteps;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const d = createHmac("sha1", Buffer.from(bytes)).update(msg).digest();
  const o = d[d.length - 1]! & 15;
  const n = ((d[o]! & 0x7f) << 24) | (d[o + 1]! << 16) | (d[o + 2]! << 8) | d[o + 3]!;
  return String(n % 1_000_000).padStart(6, "0");
}

const STEP_MS = 30_000;

/**
 * Milliseconds left in the current 30-second step. Pure, so it can be tested without waiting.
 */
export function msLeftInStep(now = Date.now()): number {
  return STEP_MS - (now % STEP_MS);
}

/**
 * A code that is safe to type a moment from now. The code is checked by the server some milliseconds to seconds after it is
 * generated (the UI has to render, the form has to submit); if a step boundary falls in between, the code is outside the
 * server's window and is rejected. So when fewer than `minRemainingMs` are left in the step, wait for the next one first.
 * `offsetSteps` keeps its meaning (for example -1 at enrolment leaves +1 free for a later step-up), counted from that fresh step.
 */
export async function freshCode(base32Secret: string, offsetSteps = 0, minRemainingMs = 5_000): Promise<string> {
  const left = msLeftInStep();
  if (left < minRemainingMs) await new Promise((r) => setTimeout(r, left + 50));
  return totp(base32Secret, offsetSteps);
}
