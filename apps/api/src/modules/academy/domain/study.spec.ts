import { describe, expect, it } from 'vitest';
import { minutesByWeekday, blockState, dueAfterBox, figure, lessonCode, median, needsReentry, nextReview, remainingMs, weekStartUtc } from './study.js';

const t = (s: string) => new Date(s);
describe('Leitner review', () => {
  const now = t('2026-11-06T10:00:00Z');
  it('promotes one box per correct review and caps at box 5 (30 days)', () => {
    expect(nextReview(1, true, now).box).toBe(2);
    expect(nextReview(5, true, now).box).toBe(5);
    expect(nextReview(4, true, now).dueAt.toISOString()).toBe(dueAfterBox(5, now).toISOString());
    expect(dueAfterBox(5, now).toISOString()).toBe('2026-12-06T10:00:00.000Z');
  });
  it('uses 1, 3, 7, 14, 30 day intervals', () => {
    expect([1, 2, 3, 4, 5].map((b) => (dueAfterBox(b, now).getTime() - now.getTime()) / 86_400_000)).toEqual([1, 3, 7, 14, 30]);
  });
  it('resets to box 1 on a miss', () => {
    const r = nextReview(4, false, now);
    expect(r).toMatchObject({ box: 1, lastResult: 'missed' });
    expect(r.dueAt.toISOString()).toBe('2026-11-07T10:00:00.000Z');
  });
});
describe('focus block time', () => {
  const b = { startedAt: t('2026-11-06T10:00:00Z'), plannedEndAt: t('2026-11-06T10:25:00Z'), pausedAt: null, completedAt: null, cancelledAt: null };
  it('counts down from the server timestamps and never goes negative', () => {
    expect(remainingMs(b, t('2026-11-06T10:10:00Z'))).toBe(15 * 60_000);
    expect(remainingMs(b, t('2026-11-06T11:00:00Z'))).toBe(0);
  });
  it('freezes while paused', () => {
    const p = { ...b, pausedAt: t('2026-11-06T10:05:00Z') };
    expect(remainingMs(p, t('2026-11-06T10:20:00Z'))).toBe(20 * 60_000);
    expect(blockState(p)).toBe('paused');
  });
  it('derives state', () => {
    expect(blockState(b)).toBe('running');
    expect(blockState({ ...b, completedAt: t('2026-11-06T10:25:00Z') })).toBe('completed');
    expect(blockState({ ...b, cancelledAt: t('2026-11-06T10:25:00Z') })).toBe('cancelled');
  });
});
describe('weeks and re-entry', () => {
  it('starts weeks on Monday (UTC)', () => {
    expect(weekStartUtc(t('2026-11-06T10:00:00Z')).toISOString()).toBe('2026-11-02T00:00:00.000Z'); // Friday -> Monday
    expect(weekStartUtc(t('2026-11-08T23:59:00Z')).toISOString()).toBe('2026-11-02T00:00:00.000Z'); // Sunday
  });
  it('re-entry at 7+ days, never without activity', () => {
    const now = t('2026-11-14T00:00:00Z');
    expect(needsReentry(t('2026-11-07T00:00:00Z'), now)).toBe(true);
    expect(needsReentry(t('2026-11-07T00:00:01Z'), now)).toBe(false);
    expect(needsReentry(null, now)).toBe(false);
  });
});
describe('small-number suppression', () => {
  it('suppresses figures from fewer than 10 learners', () => {
    expect(figure(5, 9)).toEqual({ status: 'not_enough_data', message: 'Not enough data yet' });
    expect(figure(5, 10)).toEqual({ status: 'ok', value: 5, learners: 10 });
    expect(figure(null, 50).status).toBe('not_enough_data');
  });
  it('computes medians', () => { expect(median([])).toBeNull(); expect(median([3, 1, 2])).toBe(2); expect(median([1, 2, 3, 4])).toBe(2.5); });
});

describe('lessonCode', () => {
  it('builds module.lesson from a numeric module slug prefix', () => {
    expect(lessonCode('02-instructions-and-structure', 0)).toBe('2.1');
    expect(lessonCode('00-setup', 2)).toBe('0.3');
    expect(lessonCode('10', 0)).toBe('10.1');
  });
  it('gives no code when the module slug has no numeric prefix or the lesson is unknown', () => {
    expect(lessonCode('tables', 0)).toBeNull();
    expect(lessonCode('2fa-basics', 0)).toBeNull();
    expect(lessonCode('02-x', -1)).toBeNull();
  });
});

describe('minutesByWeekday', () => {
  const ws = new Date('2026-11-02T00:00:00Z'); // a Monday
  const block = (start: string, end: string, paused = 0) => ({ startedAt: new Date(start), completedAt: new Date(end), pausedTotalMs: paused });
  it('adds focus minutes to the day each block was completed, Monday first', () => {
    const r = minutesByWeekday([block('2026-11-02T09:00:00Z', '2026-11-02T09:25:00Z'), block('2026-11-02T10:00:00Z', '2026-11-02T10:25:00Z'), block('2026-11-07T08:00:00Z', '2026-11-07T08:50:00Z')], ws);
    expect(r).toEqual([50, 0, 0, 0, 0, 50, 0]);
  });
  it('subtracts paused time and ignores blocks outside the week', () => {
    const r = minutesByWeekday([block('2026-11-03T09:00:00Z', '2026-11-03T09:30:00Z', 5 * 60_000), block('2026-11-01T23:00:00Z', '2026-11-01T23:25:00Z'), block('2026-11-09T09:00:00Z', '2026-11-09T09:25:00Z')], ws);
    expect(r).toEqual([0, 25, 0, 0, 0, 0, 0]);
  });
});
