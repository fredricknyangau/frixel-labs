import { describe, expect, it } from 'vitest';
import { maskEmail, maskEmailsDeep, maskEmailsInText } from './mask-email.js';

describe('maskEmail', () => {
  it('keeps the first character and the domain', () => {
    expect(maskEmail('alice@example.com')).toBe('a•••••@example.com');
  });
  it('masks one-character local parts the same way', () => {
    expect(maskEmail('a@example.com')).toBe('a•••••@example.com');
  });
  it('does not leak plus-addressing tags', () => {
    expect(maskEmail('alice+pilot@example.com')).toBe('a•••••@example.com');
  });
  it('normalises case', () => {
    expect(maskEmail('Alice@Example.COM')).toBe('a•••••@example.com');
  });
  it('uses the last @ so quoted locals cannot leak the tail', () => {
    expect(maskEmail('we@ird@example.com')).toBe('w•••••@example.com');
  });
  it.each(['', 'no-at-sign', '@example.com', 'alice@'])('masks %j completely', (value) => {
    const out = maskEmail(value);
    expect(out).toBe('•••••');
    expect(out).not.toContain(value || '\u0000');
  });
});

describe('maskEmailsInText / maskEmailsDeep', () => {
  it('masks emails embedded in text and leaves the rest', () => {
    expect(maskEmailsInText('Invited amina+x@example.co.ke after review')).toBe('Invited a•••••@example.co.ke after review');
    expect(maskEmailsInText('no email here')).toBe('no email here');
  });
  it('masks inside nested JSON, arrays included, without touching keys or non-strings', () => {
    const out = maskEmailsDeep({ email: 'bob@example.com', list: ['x@example.com', 3, null], nested: { n: 1, to: 'Bob <bob@example.com>' } });
    expect(out).toEqual({ email: 'b•••••@example.com', list: ['x•••••@example.com', 3, null], nested: { n: 1, to: 'Bob <b•••••@example.com>' } });
  });
  it('never leaves a full address behind', () => {
    expect(JSON.stringify(maskEmailsDeep({ a: { b: ['carol@example.com'] } }))).not.toContain('carol');
  });
});
