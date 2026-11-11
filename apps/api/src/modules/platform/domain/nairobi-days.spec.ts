import { describe, expect, it } from 'vitest';
import { nairobiDayStart, waitingLabel, windowBounds, zeroFill } from './nairobi-days.js';

describe('nairobiDayStart', () => {
  it('00:00 EAT is 21:00 UTC the previous day', () => {
    expect(nairobiDayStart(new Date('2026-11-11T10:00:00Z')).toISOString()).toBe('2026-11-10T21:00:00.000Z');
  });
  it('21:00 UTC already belongs to the next Nairobi day', () => {
    expect(nairobiDayStart(new Date('2026-11-11T21:00:00Z')).toISOString()).toBe('2026-11-11T21:00:00.000Z');
    expect(nairobiDayStart(new Date('2026-11-11T20:59:59Z')).toISOString()).toBe('2026-11-10T21:00:00.000Z');
  });
});

describe('windowBounds', () => {
  const b = windowBounds(new Date('2026-11-11T10:00:00Z'));
  it('current window is the 7 Nairobi days ending today, end is tomorrow 00:00 EAT', () => {
    expect(b.end.toISOString()).toBe('2026-11-11T21:00:00.000Z');
    expect(b.start.toISOString()).toBe('2026-11-04T21:00:00.000Z');
    expect(b.priorStart.toISOString()).toBe('2026-10-28T21:00:00.000Z');
  });
  it('keys are 14 Nairobi dates, oldest first, last is today', () => {
    expect(b.keys).toHaveLength(14);
    expect(b.keys[0]).toBe('2026-10-29');
    expect(b.keys[13]).toBe('2026-11-11');
  });
});

describe('zeroFill', () => {
  it('fills gaps with 0, keeps order, ignores unknown days', () => {
    expect(zeroFill([{ day: 'b', n: 4 }, { day: 'x', n: 9 }], ['a', 'b', 'c'])).toEqual([0, 4, 0]);
  });
});

describe('waitingLabel', () => {
  const now = new Date('2026-11-11T12:00:00Z');
  it('null when nothing waits', () => expect(waitingLabel(null, now)).toBeNull());
  it('under an hour, hours, days', () => {
    expect(waitingLabel(new Date('2026-11-11T11:30:00Z'), now)).toBe('Oldest waiting under an hour');
    expect(waitingLabel(new Date('2026-11-11T11:00:00Z'), now)).toBe('Oldest waiting 1 hour');
    expect(waitingLabel(new Date('2026-11-11T07:00:00Z'), now)).toBe('Oldest waiting 5 hours');
    expect(waitingLabel(new Date('2026-11-09T12:00:00Z'), now)).toBe('Oldest waiting 2 days');
  });
  it('a future timestamp (clock skew) never goes negative', () => {
    expect(waitingLabel(new Date('2026-11-12T00:00:00Z'), now)).toBe('Oldest waiting under an hour');
  });
});
