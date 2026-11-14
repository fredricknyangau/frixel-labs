import { describe, expect, it } from 'vitest';
import { BREAK_PRESETS, BREAK_RANGE, FOCUS_PRESETS, FOCUS_RANGE, SESSION_PRESETS, SESSION_RANGE, WEEKLY_TARGET_RANGE, blockRange, finishDecision, formatClock, inRange, localWeekday, minutesByLocalWeekday, nextStudyWindow, parseClock, rangeMessage, safeTimeZone, validateWindows, weekStartInZone, type BlockTimes } from './study.js';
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
    expect(lessonCode('02-instructions-and-structure', 0)).toBe('02.1');
    expect(lessonCode('00-setup', 2)).toBe('00.3');
    expect(lessonCode('10', 0)).toBe('10.1');
    expect(lessonCode('7-x', 1)).toBe('07.2');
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

describe('lengths (ADR-0024)', () => {
  it('accepts any whole minute inside the ranges and nothing outside', () => {
    for (const n of [5, 25, 37, 120]) expect(inRange(n, FOCUS_RANGE), `focus ${n}`).toBe(true);
    for (const n of [4, 121, 12.5, Number.NaN]) expect(inRange(n, FOCUS_RANGE), `focus ${n}`).toBe(false);
    expect([inRange(1, BREAK_RANGE), inRange(30, BREAK_RANGE), inRange(0, BREAK_RANGE), inRange(31, BREAK_RANGE)]).toEqual([true, true, false, false]);
    expect([inRange(5, SESSION_RANGE), inRange(240, SESSION_RANGE), inRange(241, SESSION_RANGE)]).toEqual([true, true, false]);
    expect([inRange(1, WEEKLY_TARGET_RANGE), inRange(28, WEEKLY_TARGET_RANGE), inRange(29, WEEKLY_TARGET_RANGE)]).toEqual([true, true, false]);
  });
  it('keeps every old value as a preset and every preset inside its range', () => {
    expect([...FOCUS_PRESETS]).toEqual([12, 25, 50]);
    expect([...BREAK_PRESETS]).toEqual([3, 5, 10]);
    expect([...SESSION_PRESETS]).toEqual([25, 50, 75]);
    expect(FOCUS_PRESETS.every((n) => inRange(n, FOCUS_RANGE))).toBe(true);
    expect(BREAK_PRESETS.every((n) => inRange(n, BREAK_RANGE))).toBe(true);
    expect(SESSION_PRESETS.every((n) => inRange(n, SESSION_RANGE))).toBe(true);
  });
  it('picks the range by kind and words the message', () => {
    expect(blockRange('focus')).toBe(FOCUS_RANGE);
    expect(blockRange('break')).toBe(BREAK_RANGE);
    expect(rangeMessage(FOCUS_RANGE)).toBe('must be between 5 and 120');
  });
});

describe('finishDecision ("I\'m done")', () => {
  const started = t('2026-11-06T10:00:00Z');
  const block = (o: Partial<BlockTimes & { pausedTotalMs: number }> = {}) => ({ startedAt: started, plannedEndAt: t('2026-11-06T10:25:00Z'), pausedAt: null, completedAt: null, cancelledAt: null, pausedTotalMs: 0, ...o });
  it('completes a running block now, counting the real minutes', () => {
    expect(finishDecision(block(), t('2026-11-06T10:18:00Z'))).toEqual({ kind: 'completed', completedAt: t('2026-11-06T10:18:00Z') });
  });
  it('never counts past the planned end of a forgotten running block', () => {
    expect(finishDecision(block(), t('2026-11-06T13:00:00Z'))).toEqual({ kind: 'completed', completedAt: t('2026-11-06T10:25:00Z') });
  });
  it('ends a paused block at pausedAt: time paused afterwards does not count', () => {
    const d = finishDecision(block({ pausedAt: t('2026-11-06T10:10:00Z') }), t('2026-11-06T11:00:00Z'));
    expect(d).toEqual({ kind: 'completed', completedAt: t('2026-11-06T10:10:00Z') });
  });
  it('subtracts time paused earlier (pausedTotalMs)', () => {
    const d = finishDecision(block({ pausedTotalMs: 9 * 60_000 }), t('2026-11-06T10:20:00Z'));
    expect(d.kind).toBe('completed'); // 20 - 9 = 11 focused minutes
  });
  it('cancels when under one minute is focused', () => {
    expect(finishDecision(block(), t('2026-11-06T10:00:59Z')).kind).toBe('cancelled');
    expect(finishDecision(block(), t('2026-11-06T10:01:00Z')).kind).toBe('completed');
    expect(finishDecision(block({ pausedAt: t('2026-11-06T10:00:30Z') }), t('2026-11-06T10:30:00Z')).kind).toBe('cancelled');
    expect(finishDecision(block({ pausedTotalMs: 9 * 60_000 }), t('2026-11-06T10:09:30Z')).kind).toBe('cancelled');
  });
  it('is a no-op on a block that is already completed or cancelled', () => {
    expect(finishDecision(block({ completedAt: t('2026-11-06T10:25:00Z') }), t('2026-11-06T11:00:00Z'))).toEqual({ kind: 'noop' });
    expect(finishDecision(block({ cancelledAt: t('2026-11-06T10:05:00Z') }), t('2026-11-06T11:00:00Z'))).toEqual({ kind: 'noop' });
  });
});

describe('weekStartInZone', () => {
  it('Sunday 22:30 UTC is already Monday 01:30 in Nairobi, so the new week started at Sunday 21:00 UTC', () => {
    const now = t('2026-11-08T22:30:00Z'); // a Sunday in UTC
    expect(weekStartInZone(now, 'Africa/Nairobi').toISOString()).toBe('2026-11-08T21:00:00.000Z');
    expect(weekStartUtc(now).toISOString()).toBe('2026-11-02T00:00:00.000Z'); // the UTC week is still last week's
    expect(localWeekday(now, 'Africa/Nairobi')).toBe(0);
  });
  it('handles a week that contains the European DST change (London, clocks back 2026-10-25)', () => {
    // Friday 30 Oct 2026 in London is GMT; the week began Monday 26 Oct 00:00 GMT.
    expect(weekStartInZone(t('2026-10-30T12:00:00Z'), 'Europe/London').toISOString()).toBe('2026-10-26T00:00:00.000Z');
    // Sunday 25 Oct 2026 23:30 UTC is after the change (GMT): the week began Monday 19 Oct 00:00 BST = 18 Oct 23:00 UTC.
    expect(weekStartInZone(t('2026-10-25T23:30:00Z'), 'Europe/London').toISOString()).toBe('2026-10-18T23:00:00.000Z');
  });
  it('falls back to Africa/Nairobi when the stored zone is invalid', () => {
    const now = t('2026-11-08T22:30:00Z');
    expect(safeTimeZone('Not/AZone')).toBe('Africa/Nairobi');
    expect(weekStartInZone(now, 'Not/AZone').toISOString()).toBe(weekStartInZone(now, 'Africa/Nairobi').toISOString());
  });
  it('buckets minutes by the learner\'s local day', () => {
    const now = t('2026-11-05T10:00:00Z');
    const blocks = [
      { startedAt: t('2026-11-01T20:30:00Z'), completedAt: t('2026-11-01T21:00:00Z'), pausedTotalMs: 0 }, // Sunday 21:00 UTC = Monday 00:00 Nairobi: Monday
      { startedAt: t('2026-11-01T20:00:00Z'), completedAt: t('2026-11-01T20:30:00Z'), pausedTotalMs: 0 }, // Sunday 23:30 Nairobi: LAST week
    ];
    expect(minutesByLocalWeekday(blocks, now, 'Africa/Nairobi')).toEqual([30, 0, 0, 0, 0, 0, 0]);
  });
});

describe('study windows', () => {
  const w = (weekday: number, start: string, end: string) => ({ weekday, start, end });
  it('parses clock text, allowing 24:00 only as an end', () => {
    expect([parseClock('00:00', false), parseClock('19:05', false), parseClock('24:00', true), parseClock('24:00', false), parseClock('24:01', true), parseClock('7:00', false), parseClock('19:60', false)]).toEqual([0, 1145, 1440, null, null, null, null]);
    expect([formatClock(0), formatClock(1145), formatClock(1440)]).toEqual(['00:00', '19:05', '24:00']);
  });
  it('accepts valid windows and returns them sorted by weekday then start', () => {
    const r = validateWindows([w(2, '19:00', '21:00'), w(0, '19:00', '21:00'), w(0, '06:00', '07:00'), w(6, '22:00', '24:00')]);
    expect(r).toEqual({ ok: true, windows: [{ weekday: 0, startMinute: 360, endMinute: 420 }, { weekday: 0, startMinute: 1140, endMinute: 1260 }, { weekday: 2, startMinute: 1140, endMinute: 1260 }, { weekday: 6, startMinute: 1320, endMinute: 1440 }] });
  });
  it('refuses an overlap on the same weekday but allows back-to-back and other days', () => {
    expect(validateWindows([w(0, '19:00', '21:00'), w(0, '20:00', '22:00')])).toMatchObject({ ok: false, errors: { 'windows.1.start': expect.any(Array) } });
    expect(validateWindows([w(0, '19:00', '21:00'), w(0, '21:00', '22:00')]).ok).toBe(true);
    expect(validateWindows([w(0, '19:00', '21:00'), w(1, '19:00', '21:00')]).ok).toBe(true);
  });
  it('refuses under 15 minutes and accepts exactly 15', () => {
    expect(validateWindows([w(0, '19:00', '19:14')])).toMatchObject({ ok: false, errors: { 'windows.0.end': expect.any(Array) } });
    expect(validateWindows([w(0, '19:00', '19:15')]).ok).toBe(true);
  });
  it('refuses more than 21 windows', () => {
    const many = Array.from({ length: 22 }, (_, i) => w(i % 7, `${String(Math.floor(i / 7) * 6).padStart(2, '0')}:00`, `${String(Math.floor(i / 7) * 6 + 1).padStart(2, '0')}:00`));
    expect(validateWindows(many)).toMatchObject({ ok: false, errors: { windows: ['at most 21 windows'] } });
    expect(validateWindows(many.slice(0, 21)).ok).toBe(true);
  });
  it('allows 24:00 as an end and refuses a window that crosses midnight, a bad weekday and bad text', () => {
    expect(validateWindows([w(3, '23:00', '24:00')]).ok).toBe(true);
    expect(validateWindows([w(3, '23:00', '01:00')])).toMatchObject({ ok: false });
    expect(validateWindows([w(3, '24:00', '24:00')])).toMatchObject({ ok: false });
    expect(validateWindows([w(7, '19:00', '20:00')])).toMatchObject({ ok: false, errors: { 'windows.0.weekday': expect.any(Array) } });
    expect(validateWindows([w(0, '7pm', '8pm')])).toMatchObject({ ok: false });
  });
  it('finds the current window, else the next one, wrapping into next week; null with none', () => {
    const rows = [{ weekday: 2, startMinute: 1140, endMinute: 1260 }]; // Wednesday 19:00-21:00
    expect(nextStudyWindow(t('2026-11-04T16:30:00Z'), 'Africa/Nairobi', rows)).toEqual({ weekday: 2, start: '19:00', end: '21:00', now: true }); // Wed 19:30 EAT
    expect(nextStudyWindow(t('2026-11-02T09:00:00Z'), 'Africa/Nairobi', rows)).toEqual({ weekday: 2, start: '19:00', end: '21:00', now: false }); // Monday
    expect(nextStudyWindow(t('2026-11-04T18:30:00Z'), 'Africa/Nairobi', rows)?.now).toBe(false); // Wed 21:30 EAT, after it: next week's
    expect(nextStudyWindow(t('2026-11-04T18:30:00Z'), 'Africa/Nairobi', [])).toBeNull();
  });
});
