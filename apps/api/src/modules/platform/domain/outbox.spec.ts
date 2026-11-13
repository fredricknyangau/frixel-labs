import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { afterFailure, BACKOFF_MS, emailsRemainingToday, MAX_ATTEMPTS, nextNairobiDayStart } from './delivery-policy.js';
import { assertAddress, buildMime, encodeHeaderWord, MimeError } from './mime.js';
import { decryptPayload, deriveOutboxKey, encryptPayload } from './outbox-crypto.js';

describe('outbox payload encryption', () => {
  const key = deriveOutboxKey(randomBytes(32));

  it('round-trips and never contains the plaintext', () => {
    const payload = { to: 'amina@example.com', subject: 'Invite', text: 'https://x.example/invite/SECRET_TOKEN_123' };
    const stored = encryptPayload(payload, key);
    expect(stored.includes(Buffer.from('SECRET_TOKEN_123'))).toBe(false);
    expect(stored.includes(Buffer.from('amina@example.com'))).toBe(false);
    expect(decryptPayload(stored, key)).toEqual(payload);
  });

  it('uses a fresh IV each time and refuses a tampered or wrongly keyed payload', () => {
    const a = encryptPayload({ a: 1 }, key);
    expect(a.equals(encryptPayload({ a: 1 }, key))).toBe(false);
    const tampered = Buffer.from(a);
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 1;
    expect(() => decryptPayload(tampered, key)).toThrow();
    expect(() => decryptPayload(a, deriveOutboxKey(randomBytes(32)))).toThrow();
  });

  it('derives a key that is not the master key and is stable for one master', () => {
    const master = randomBytes(32);
    expect(deriveOutboxKey(master).equals(master)).toBe(false);
    expect(deriveOutboxKey(master).equals(deriveOutboxKey(master))).toBe(true);
    expect(() => deriveOutboxKey(Buffer.alloc(16))).toThrow();
  });
});

describe('delivery policy', () => {
  it('backs off 1 min, 5 min, 30 min, 2 h, 6 h and dies on the 6th failure', () => {
    expect(BACKOFF_MS.map((ms) => ms / 60_000)).toEqual([1, 5, 30, 120, 360]);
    expect([1, 2, 3, 4, 5].map((n) => afterFailure(n, true))).toEqual(BACKOFF_MS.map((delayMs) => ({ dead: false, delayMs })));
    expect(afterFailure(MAX_ATTEMPTS, true)).toEqual({ dead: true });
  });

  it('a non-retryable failure is dead at once; Retry-After can only lengthen the wait', () => {
    expect(afterFailure(1, false)).toEqual({ dead: true });
    expect(afterFailure(1, true, 10 * 60_000)).toEqual({ dead: false, delayMs: 10 * 60_000 });
    expect(afterFailure(3, true, 1000)).toEqual({ dead: false, delayMs: 30 * 60_000 });
  });

  it('caps emails at 400 per Nairobi day and resets at Nairobi midnight', () => {
    expect(emailsRemainingToday(0)).toBe(400);
    expect(emailsRemainingToday(399)).toBe(1);
    expect(emailsRemainingToday(400)).toBe(0);
    expect(emailsRemainingToday(900)).toBe(0);
    // 21:30 UTC on 13 Nov is 00:30 EAT on 14 Nov, so the next day starts 15 Nov 00:00 EAT = 14 Nov 21:00 UTC.
    expect(nextNairobiDayStart(new Date('2026-11-13T21:30:00Z')).toISOString()).toBe('2026-11-14T21:00:00.000Z');
  });
});

describe('MIME builder', () => {
  const base = { fromName: 'Frixel Academy', fromAddress: 'frixel@example.com', to: 'amina@example.com', subject: 'Hello', text: 'Plain', html: '<p>Html</p>' };
  const decodeParts = (mime: string) => [...mime.matchAll(/base64\r\n\r\n([\s\S]*?)\r\n--/g)].map((m) => Buffer.from(m[1]!.replace(/\r\n/g, ''), 'base64').toString('utf8'));

  it('is multipart/alternative with UTF-8 text and HTML parts', () => {
    const mime = buildMime(base, 'b1');
    expect(mime).toContain('Content-Type: multipart/alternative; boundary="b1"');
    expect(mime).toContain('From: "Frixel Academy" <frixel@example.com>');
    expect(decodeParts(mime)).toEqual(['Plain', '<p>Html</p>']);
    expect(mime.endsWith('--b1--\r\n')).toBe(true);
  });

  it('encodes a non-ASCII subject as =?UTF-8?B?...?= and keeps multibyte characters whole', () => {
    expect(encodeHeaderWord('Hello')).toBe('Hello');
    const subject = 'Karibu Frixel Academy, Wanjiru. Habari ya asubuhi, tumepokea ombi lako 🎓🎓🎓';
    const encoded = encodeHeaderWord(subject);
    const words = encoded.split('\r\n ');
    expect(words.every((w) => /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/.test(w) && w.length <= 75)).toBe(true);
    const decoded = words.map((w) => Buffer.from(w.slice(10, -2), 'base64').toString('utf8')).join('');
    expect(decoded).toBe(subject);
  });

  it('refuses header injection in To, From, Subject, Reply-To and the From name', () => {
    expect(() => buildMime({ ...base, to: 'a@example.com\r\nBcc: evil@example.com' })).toThrow(MimeError);
    expect(() => buildMime({ ...base, fromAddress: 'a@example.com\nX: y' })).toThrow(MimeError);
    expect(() => buildMime({ ...base, subject: 'Hi\r\nBcc: evil@example.com' })).toThrow(MimeError);
    expect(() => buildMime({ ...base, replyTo: 'a@example.com\r\nBcc: e@example.com' })).toThrow(MimeError);
    expect(() => buildMime({ ...base, fromName: 'Frixel\r\nBcc: e@example.com' })).toThrow(MimeError);
    expect(() => buildMime({ ...base, fromName: 'Frixel" <evil@example.com>' })).toThrow(MimeError);
  });

  it('applies a strict address check', () => {
    for (const bad of ['', 'plain', 'a@b', 'a b@example.com', '<a@example.com>', 'a@example.com, b@example.com', 'a@@example.com']) {
      expect(() => assertAddress('To', bad), bad).toThrow(MimeError);
    }
    expect(assertAddress('To', 'first.last+tag@sub.example.co.ke')).toBe('first.last+tag@sub.example.co.ke');
  });
});
