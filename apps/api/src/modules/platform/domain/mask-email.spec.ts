import { describe, expect, it } from 'vitest';
import { maskEmail } from './mask-email.js';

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
