/**
 * Hand-built MIME for the Gmail API (ADR-0023): multipart/alternative with UTF-8 text and HTML parts and an
 * RFC 2047 encoded subject. Header values are refused if they contain CR or LF (header injection) and
 * addresses must pass a strict check. Plain TypeScript.
 */
import { randomBytes } from 'node:crypto';

export interface MimeInput {
  fromName: string;
  fromAddress: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}

const ADDRESS = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export class MimeError extends Error {}

export function assertNoLineBreaks(label: string, value: string): void {
  if (/[\r\n\0]/.test(value)) throw new MimeError(`${label} contains a line break`);
}

export function assertAddress(label: string, value: string): string {
  assertNoLineBreaks(label, value);
  if (value.length > 254 || !ADDRESS.test(value)) throw new MimeError(`${label} is not a valid email address`);
  return value;
}

/** `=?UTF-8?B?...?=` per RFC 2047, split into words of at most 45 source bytes so no line exceeds 75 characters. */
export function encodeHeaderWord(value: string): string {
  assertNoLineBreaks('header', value);
  if (/^[\x20-\x7e]*$/.test(value) && !value.includes('=?')) return value;
  const bytes = Buffer.from(value, 'utf8');
  const words: string[] = [];
  let start = 0;
  while (start < bytes.length) {
    let end = Math.min(start + 45, bytes.length);
    while (end < bytes.length && (bytes[end]! & 0xc0) === 0x80) end--; // never split a UTF-8 sequence
    words.push(`=?UTF-8?B?${bytes.subarray(start, end).toString('base64')}?=`);
    start = end;
  }
  return words.join('\r\n ');
}

const wrap64 = (b64: string) => b64.replace(/.{1,76}/g, '$&\r\n').trimEnd();
const b64 = (s: string) => wrap64(Buffer.from(s, 'utf8').toString('base64'));

export function buildMime(input: MimeInput, boundary = `frixel_${randomBytes(12).toString('hex')}`): string {
  const from = assertAddress('From', input.fromAddress);
  const to = assertAddress('To', input.to);
  const replyTo = input.replyTo ? assertAddress('Reply-To', input.replyTo) : undefined;
  assertNoLineBreaks('From name', input.fromName);
  assertNoLineBreaks('Subject', input.subject);
  if (/["<>\\]/.test(input.fromName)) throw new MimeError('From name contains a forbidden character');
  const fromName = /^[\x20-\x7e]*$/.test(input.fromName) ? `"${input.fromName}"` : encodeHeaderWord(input.fromName);
  const lines = [
    `From: ${fromName} <${from}>`,
    `To: ${to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${encodeHeaderWord(input.subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    b64(input.text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    b64(input.html),
    `--${boundary}--`,
    '',
  ];
  return lines.join('\r\n');
}

export const base64url = (s: string): string => Buffer.from(s, 'utf8').toString('base64url');
