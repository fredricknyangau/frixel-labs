/**
 * Encryption of outbox payloads at rest (ADR-0023). AES-256-GCM with a key derived from the master key
 * (MFA_ENCRYPTION_KEY) by HKDF-SHA256 with info `frixel-outbox-v1`, so the outbox never uses the master key
 * itself. Stored as bytes: [version 1][iv 12][tag 16][ciphertext]. Plain TypeScript (node:crypto only).
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const VERSION = 1;
const INFO = 'frixel-outbox-v1';

export function deriveOutboxKey(master: Buffer): Buffer {
  if (master.length !== 32) throw new Error('master key must be 32 bytes');
  return Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), INFO, 32));
}

export function encryptPayload(payload: unknown, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]);
}

export function decryptPayload<T>(stored: Uint8Array, key: Buffer): T {
  const buf = Buffer.from(stored);
  if (buf.length < 30 || buf[0] !== VERSION) throw new Error('unsupported payload format');
  const decipher = createDecipheriv('aes-256-gcm', key, buf.subarray(1, 13));
  decipher.setAuthTag(buf.subarray(13, 29));
  return JSON.parse(Buffer.concat([decipher.update(buf.subarray(29)), decipher.final()]).toString('utf8')) as T;
}
