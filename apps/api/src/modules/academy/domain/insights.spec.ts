import { describe, expect, it } from 'vitest';
import { excerpt, rate, resolveWindow } from './insights.js';

const NOW = new Date('2026-11-12T21:30:00Z'); // 00:30 on 13 Nov in Nairobi

describe('insight window', () => {
  it('defaults to the last 30 Nairobi days including today', () => {
    expect(resolveWindow(undefined, undefined, NOW)).toEqual({ from: '2026-10-15', to: '2026-11-13' });
  });
  it('accepts an explicit window and a single day', () => {
    expect(resolveWindow('2026-11-01', '2026-11-07', NOW)).toEqual({ from: '2026-11-01', to: '2026-11-07' });
    expect(resolveWindow('2026-11-07', '2026-11-07', NOW)).toEqual({ from: '2026-11-07', to: '2026-11-07' });
  });
  it('rejects inverted, malformed, impossible and oversized windows', () => {
    expect(resolveWindow('2026-11-08', '2026-11-07', NOW)).toBeNull();
    expect(resolveWindow('yesterday', undefined, NOW)).toBeNull();
    expect(resolveWindow('2026-02-30', '2026-03-01', NOW)).toBeNull();
    expect(resolveWindow('2025-01-01', '2026-11-07', NOW)).toBeNull();
  });
});

describe('rate and excerpt', () => {
  it('rate is null with nobody, otherwise 0..1 with 3 decimals', () => {
    expect(rate(0, 0)).toBeNull();
    expect(rate(1, 3)).toBe(0.333);
    expect(rate(3, 3)).toBe(1);
  });
  it('excerpt strips markup and entities and caps the length', () => {
    expect(excerpt('<p>What is <code>a &lt; b</code>?</p>')).toBe('What is a < b ?');
    const long = excerpt(`<p>${'word '.repeat(100)}</p>`);
    expect(long.length).toBeLessThanOrEqual(140);
    expect(long.endsWith('…')).toBe(true);
  });
});
