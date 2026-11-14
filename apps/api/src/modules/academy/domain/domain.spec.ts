import { describe, expect, it } from 'vitest';
import { isCompletable, lessonStates, pathOrderBlocks, resumeLessonId, unmetPrerequisites, type OutlineLesson, type ProgressSnapshot } from './progress-rules.js';
import { answerProblems, hasPassed, scoreAttempt, type ScorableQuestion } from './scoring.js';

const q = (id: string, type: ScorableQuestion['type'], correct: string[], all: string[], points = 1): ScorableQuestion => ({
  id, type, points, options: all.map((o) => ({ id: o, isCorrect: correct.includes(o) })),
});
const single = q('q1', 'single_choice', ['b'], ['a', 'b', 'c']);
const multi = q('q2', 'multiple_select', ['a', 'c'], ['a', 'b', 'c', 'd']);
const tf = q('q3', 'true_false', ['t'], ['t', 'f']);
const all = [single, multi, tf];

describe('scoring', () => {
  it('scores single choice', () => {
    expect(scoreAttempt([single], { q1: ['b'] }).score).toBe(1);
    expect(scoreAttempt([single], { q1: ['a'] }).score).toBe(0);
  });
  it('multiple select is all-or-nothing on the SET', () => {
    expect(scoreAttempt([multi], { q2: ['c', 'a'] }).score).toBe(1); // order of selection is irrelevant
    expect(scoreAttempt([multi], { q2: ['a'] }).score).toBe(0); // partial is wrong
    expect(scoreAttempt([multi], { q2: ['a', 'c', 'd'] }).score).toBe(0); // extra is wrong
  });
  it('scores true/false', () => {
    expect(scoreAttempt([tf], { q3: ['t'] }).score).toBe(1);
    expect(scoreAttempt([tf], { q3: ['f'] }).score).toBe(0);
  });
  it('is invariant to option order (shuffle invariance)', () => {
    const shuffled = { ...multi, options: [...multi.options].reverse() };
    const a = scoreAttempt([multi], { q2: ['a', 'c'] });
    const b = scoreAttempt([shuffled], { q2: ['a', 'c'] });
    expect(b).toEqual(a);
  });
  it('weights points and computes percent / pass', () => {
    const r = scoreAttempt([q('x', 'single_choice', ['a'], ['a', 'b', 'c'], 3), single], { x: ['a'], q1: ['a'] });
    expect([r.score, r.maxScore, r.percent]).toEqual([3, 4, 75]);
    expect(hasPassed(75, 80)).toBe(false);
    expect(hasPassed(80, 80)).toBe(true);
  });
  it('is deterministic', () => {
    const a = { q1: ['b'], q2: ['a', 'c'], q3: ['f'] };
    expect(scoreAttempt(all, a)).toEqual(scoreAttempt(all, a));
  });
});

describe('answerProblems (malformed answers)', () => {
  const ok = { q1: ['b'], q2: ['a'], q3: ['t'] };
  it('accepts well-formed answers', () => expect(answerProblems(ok, all)).toEqual([]));
  it.each([
    ['not an object', 'nope'],
    ['an array', []],
    ['null', null],
    ['missing question', { q1: ['b'], q2: ['a'] }],
    ['unknown question', { ...ok, zzz: ['a'] }],
    ['string instead of array', { ...ok, q1: 'b' }],
    ['non-string option', { ...ok, q1: [1] }],
    ['option from another question', { ...ok, q1: ['t'] }],
    ['two selections for single choice', { ...ok, q1: ['a', 'b'] }],
    ['empty selection', { ...ok, q2: [] }],
    ['duplicate option', { ...ok, q2: ['a', 'a'] }],
  ])('rejects %s', (_n, bad) => expect(answerProblems(bad, all).length).toBeGreaterThan(0));
});

describe('progress rules', () => {
  const lessons: OutlineLesson[] = [
    { id: 'a', position: 1, requires: [] },
    { id: 'b', position: 2, requires: ['a'] },
    { id: 'c', position: 3, requires: ['b'] },
  ];
  const p = (entries: Record<string, ProgressSnapshot['status']>, last: Record<string, number> = {}) =>
    new Map(Object.entries(entries).map(([id, status]) => [id, { status, lastViewedAt: last[id] ? new Date(last[id]!) : null }]));

  it('locks lessons until prerequisites are completed', () => {
    const s = lessonStates(lessons, p({}));
    expect([s.get('a'), s.get('b'), s.get('c')]).toEqual(['not_started', 'locked', 'locked']);
    const s2 = lessonStates(lessons, p({ a: 'completed' }));
    expect([s2.get('a'), s2.get('b'), s2.get('c')]).toEqual(['completed', 'not_started', 'locked']);
  });
  it('a locked course locks every lesson not already completed', () => {
    const s = lessonStates(lessons, p({ a: 'completed' }), true);
    expect([s.get('a'), s.get('b')]).toEqual(['completed', 'locked']);
  });
  it('lists unmet prerequisites', () => {
    expect(unmetPrerequisites(lessons[2]!, p({ a: 'completed' }))).toEqual(['b']);
  });
  it('completion needs view + confirmation (+ passed quiz if any)', () => {
    expect(isCompletable({ viewed: true, understood: true, hasAssessment: false, assessmentPassed: false })).toBe(true);
    expect(isCompletable({ viewed: true, understood: false, hasAssessment: false, assessmentPassed: false })).toBe(false);
    expect(isCompletable({ viewed: false, understood: true, hasAssessment: false, assessmentPassed: false })).toBe(false);
    expect(isCompletable({ viewed: true, understood: true, hasAssessment: true, assessmentPassed: false })).toBe(false);
    expect(isCompletable({ viewed: true, understood: true, hasAssessment: true, assessmentPassed: true })).toBe(true);
  });
  it('resume prefers the most recently viewed in-progress lesson, else the first open one', () => {
    const prog = p({ a: 'completed', b: 'in_progress' }, { b: 100 });
    expect(resumeLessonId(lessons, prog, lessonStates(lessons, prog))).toBe('b');
    const fresh = p({});
    expect(resumeLessonId(lessons, fresh, lessonStates(lessons, fresh))).toBe('a');
    const done = p({ a: 'completed', b: 'completed', c: 'completed' });
    expect(resumeLessonId(lessons, done, lessonStates(lessons, done))).toBeNull();
  });
});

import { canSubmit, linkProblems, reviewProblems, STAGES } from './capstone.js';
describe('capstone rules', () => {
  it('has the 8 SDLC stages in order', () => expect(STAGES.map((s) => s.stage)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]));
  it('only allows submission when nothing is pending or accepted', () => {
    expect(canSubmit('not_started')).toBe(true);
    expect(canSubmit('revision_requested')).toBe(true);
    expect(canSubmit('submitted')).toBe(false);
    expect(canSubmit('accepted')).toBe(false);
  });
  it('validates links', () => {
    expect(linkProblems(['https://github.com/a/b'])).toEqual([]);
    expect(linkProblems(['javascript:alert(1)']).length).toBeGreaterThan(0);
    expect(linkProblems(['https://user:pw@example.com']).length).toBeGreaterThan(0);
    expect(linkProblems(Array(6).fill('https://a.example')).length).toBeGreaterThan(0);
    expect(linkProblems('x').length).toBeGreaterThan(0);
  });
  it('validates reviews', () => {
    expect(reviewProblems('accepted', { design_judgement: 3 })).toEqual([]);
    expect(reviewProblems('accepted', { design_judgement: 1 }).length).toBeGreaterThan(0);
    expect(reviewProblems('revision_requested', { design_judgement: 1 })).toEqual([]);
    expect(reviewProblems('accepted', {}).length).toBeGreaterThan(0);
    expect(reviewProblems('accepted', { bogus: 3 }).length).toBeGreaterThan(0);
    expect(reviewProblems('accepted', { design_judgement: 5 }).length).toBeGreaterThan(0);
    expect(reviewProblems('maybe', { design_judgement: 3 }).length).toBeGreaterThan(0);
  });
});

describe('path order (slice E7)', () => {
  const lesson = (id: string, position: number): OutlineLesson => ({ id, position, requires: [] });
  const lessons = [lesson('a', 1), lesson('b', 2), lesson('c', 3)];
  const snap = (status: ProgressSnapshot['status'], viewed: Date | null = null): ProgressSnapshot => ({ status, lastViewedAt: viewed });

  it('locks lesson n+1 until lesson n is complete', () => {
    expect([...pathOrderBlocks(lessons, new Map())]).toEqual([['b', 'a'], ['c', 'b']]);
    const afterA = new Map([['a', snap('completed')]]);
    expect([...pathOrderBlocks(lessons, afterA)]).toEqual([['c', 'b']]);
    expect(pathOrderBlocks(lessons, new Map([['a', snap('completed')], ['b', snap('completed')]])).size).toBe(0);
  });
  it('an in-progress lesson (quiz not yet passed) does not unlock the next one', () => {
    expect(pathOrderBlocks(lessons, new Map([['a', snap('in_progress', new Date())]])).get('b')).toBe('a');
  });
  it('a learner who already has progress past a lock keeps access: nobody loses work', () => {
    // progress on c means b (and a) are behind the learner, whatever the state of a
    const reached = new Map([['c', snap('in_progress', new Date())]]);
    expect(pathOrderBlocks(lessons, reached).size).toBe(0);
    expect(pathOrderBlocks(lessons, new Map([['b', snap('in_progress', new Date())]])).has('b')).toBe(false);
  });
  it('feeds the lesson states: blocked lessons are locked, completed ones stay completed', () => {
    const progress = new Map([['a', snap('completed')]]);
    const states = lessonStates(lessons, progress, false, pathOrderBlocks(lessons, progress));
    expect([...states]).toEqual([['a', 'completed'], ['b', 'not_started'], ['c', 'locked']]);
  });
  it('a lesson with no path blocks (a course outside a path) is never locked by order', () => {
    expect([...lessonStates(lessons, new Map())].map(([, s]) => s)).toEqual(['not_started', 'not_started', 'not_started']);
  });
});
