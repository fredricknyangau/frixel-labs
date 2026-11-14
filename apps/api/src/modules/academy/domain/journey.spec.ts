import { describe, expect, it } from 'vitest';
import { toolUnlocks } from './journey.js';

describe('journey tool unlocks', () => {
  it('a brand-new learner has every tool closed, each with what opens it', () => {
    const u = toolUnlocks({ sessionsCompleted: 0, quizAttempts: 0 });
    expect(u.journal).toEqual({ open: false, opensWhen: 'Opens after your first study session', have: 0, need: 1 });
    expect(u.review).toMatchObject({ open: false, need: 1 });
    expect(u.method).toMatchObject({ open: false, have: 0, need: 3 });
  });
  it('the first completed session opens the journal; the first quiz attempt opens review', () => {
    const u = toolUnlocks({ sessionsCompleted: 1, quizAttempts: 1 });
    expect(u.journal.open).toBe(true);
    expect(u.review.open).toBe(true);
    expect(u.method).toMatchObject({ open: false, have: 1, need: 3 });
  });
  it('the method trial opens at exactly three sessions, and progress never reads above the target', () => {
    expect(toolUnlocks({ sessionsCompleted: 2, quizAttempts: 0 }).method.open).toBe(false);
    expect(toolUnlocks({ sessionsCompleted: 3, quizAttempts: 0 }).method.open).toBe(true);
    expect(toolUnlocks({ sessionsCompleted: 40, quizAttempts: 0 }).method).toMatchObject({ have: 3, need: 3 });
  });
  it('treats bad counts as zero rather than opening anything', () => {
    expect(toolUnlocks({ sessionsCompleted: -5, quizAttempts: Number.NaN }).journal.open).toBe(false);
  });
});
