import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { answersFor, attemptBody, BASE, currentVersionId, getAs, learnerWithAccess, markStepsDone, postAs, publishFixture } from '../support/learn.js';

/** Slice E7: guided session steps are recorded by the server, in order, and `complete` refuses until all four are done. */
const A = '/api/v1/academy';
let t: TestApp;
beforeAll(async () => { t = await createTestApp(); });
afterAll(async () => { await t.app.close(); });
beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

const step = (cookie: string, id: string, name: string) => postAs(t, cookie, `${A}/me/sessions/${id}/steps/${name}`);
async function newSession(cookie: string, body: object = {}) { return (await postAs(t, cookie, `${A}/me/sessions`).send(body).expect(201)).body as { id: string }; }
async function finishedFocusBlock(cookie: string, sessionId: string) {
  const b = (await postAs(t, cookie, `${A}/me/sessions/${sessionId}/blocks`).send({ kind: 'focus', minutes: 25 }).expect(200)).body as { id: string };
  await t.prisma.focusBlock.update({ where: { id: b.id }, data: { startedAt: new Date(Date.now() - 10 * 60_000), plannedEndAt: new Date(Date.now() + 15 * 60_000) } });
  await postAs(t, cookie, `${A}/me/blocks/${b.id}/finish`).expect(200); // finish early counts
}

describe('authentication and ownership', () => {
  it('401 without a session; another user\'s session is 404; an unknown step is 400', async () => {
    await postAs(t, '', `${A}/me/sessions/0197a0aa-0000-7000-8000-000000000001/steps/plan`).expect(401);
    const a = await learnerWithAccess(t, 'sa@example.com');
    const b = await learnerWithAccess(t, 'sb@example.com');
    const s = await newSession(a.cookie, { goalText: 'x' });
    await step(b.cookie, s.id, 'plan').expect(404);
    await step(a.cookie, s.id, 'dance').expect(400);
  });
});

describe('the step flow', () => {
  it('own session, no lesson: every step needs its evidence, in order; Check has nothing to submit; complete needs all four', async () => {
    const a = await learnerWithAccess(t, 'own@example.com');
    const s = await newSession(a.cookie, { plannedMinutes: 37 });
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body).toMatchObject({ steps: { plan: false, focus: false, check: false, reflect: false }, step: 'plan', plannedMinutes: 37 });

    await step(a.cookie, s.id, 'focus').expect(409); // Plan first
    await step(a.cookie, s.id, 'plan').expect(409); // no goal and no lesson
    await t.prisma.studySession.update({ where: { id: s.id }, data: { goalText: 'Learn joins' } });
    expect((await step(a.cookie, s.id, 'plan').expect(200)).body).toMatchObject({ steps: { plan: true }, step: 'focus' });
    await step(a.cookie, s.id, 'plan').expect(200); // idempotent

    await step(a.cookie, s.id, 'focus').expect(409); // no completed block yet
    await finishedFocusBlock(a.cookie, s.id);
    expect((await step(a.cookie, s.id, 'focus').expect(200)).body).toMatchObject({ steps: { plan: true, focus: true }, step: 'check' });

    await step(a.cookie, s.id, 'reflect').expect(409); // Check first
    expect((await step(a.cookie, s.id, 'check').expect(200)).body.steps.check).toBe(true); // no lesson: "No check for this session"

    await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/complete`).expect(409); // Reflect is not done
    await step(a.cookie, s.id, 'reflect').expect(409); // no journal line yet
    await postAs(t, a.cookie, `${A}/me/journal`).send({ sessionId: s.id, learned: 'a join' }).expect(201);
    expect((await step(a.cookie, s.id, 'reflect').expect(200)).body).toMatchObject({ step: 'done' });
    expect((await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/complete`).expect(200)).body.status).toBe('completed');
    await step(a.cookie, s.id, 'plan').expect(409); // an ended session takes no more steps
  });

  it('with a lesson, Check needs a submitted attempt (a wrong answer counts) and a reload restores the step', async () => {
    const a = await learnerWithAccess(t, 'lesson@example.com');
    const lesson = await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await step(a.cookie, s.id, 'plan').expect(200); // a lesson is a goal
    await finishedFocusBlock(a.cookie, s.id);
    await step(a.cookie, s.id, 'focus').expect(200);
    await step(a.cookie, s.id, 'check').expect(409); // lesson A has a quiz and none was submitted
    const vid = await currentVersionId(t, 'lesson-a');
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
    await step(a.cookie, s.id, 'check').expect(200); // pass is not required
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body).toMatchObject({ steps: { plan: true, focus: true, check: true, reflect: false }, step: 'reflect' });
    expect((await getAs(t, a.cookie, `${A}/me/sessions`).expect(200)).body.items[0].step).toBe('reflect');
  });

  it('a block that was cancelled under a minute is not Focus done', async () => {
    const a = await learnerWithAccess(t, 'short@example.com');
    const s = await newSession(a.cookie, { goalText: 'x' });
    await step(a.cookie, s.id, 'plan').expect(200);
    const b = (await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind: 'focus', minutes: 25 }).expect(200)).body as { id: string };
    await postAs(t, a.cookie, `${A}/me/blocks/${b.id}/finish`).expect(200); // started just now: cancelled
    await step(a.cookie, s.id, 'focus').expect(409);
  });

  it('ending a block is idempotent for the timer and "I\'m done", the server then reports the unlock, and nobody else can end or read it', async () => {
    const a = await learnerWithAccess(t, 'ia@example.com');
    const other = await learnerWithAccess(t, 'ib@example.com', false);
    const s = await newSession(a.cookie, { goalText: 'x' });
    await step(a.cookie, s.id, 'plan').expect(200);
    const b = (await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind: 'focus', minutes: 25 }).expect(200)).body as { id: string };
    // locked: nothing completed yet, so the server refuses the focus step and reports no completed block
    await step(a.cookie, s.id, 'focus').expect(409);
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body.recap.focusBlocksCompleted).toBe(0);
    // the timer ran out (server time): the client ends it with finish; the planned end is the completion time, never later
    const plannedEndAt = new Date(Date.now() - 2000);
    await t.prisma.focusBlock.update({ where: { id: b.id }, data: { startedAt: new Date(plannedEndAt.getTime() - 25 * 60_000), plannedEndAt } });
    const first = (await postAs(t, a.cookie, `${A}/me/blocks/${b.id}/finish`).expect(200)).body;
    expect(first).toMatchObject({ state: 'completed', outcome: 'completed' });
    // timer end + a click + a retry + a double click, all at once: one completed row, same answer, no error
    const again = await Promise.all([1, 2, 3, 4].map(() => postAs(t, a.cookie, `${A}/me/blocks/${b.id}/finish`)));
    expect(again.every((r) => r.status === 200 && r.body.state === 'completed')).toBe(true);
    expect(await t.prisma.focusBlock.count({ where: { sessionId: s.id } })).toBe(1);
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id: b.id } })).completedAt!.getTime()).toBe(plannedEndAt.getTime());
    // unlocked: the server now reports the completed block and accepts the step, repeatedly
    const view = (await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body;
    expect(view.recap.focusBlocksCompleted).toBe(1);
    await step(a.cookie, s.id, 'focus').expect(200);
    const done = (await step(a.cookie, s.id, 'focus').expect(200)).body; // idempotent
    expect(done.steps).toMatchObject({ plan: true, focus: true, check: false });
    // another learner: 404 for the block and for the session
    await postAs(t, other.cookie, `${A}/me/blocks/${b.id}/finish`).expect(404);
    await getAs(t, other.cookie, `${A}/me/sessions/${s.id}`).expect(404);
    await step(other.cookie, s.id, 'focus').expect(404);
  });

  it('the server reports `unlocked.focus`; four parallel FIRST finishes make one transition and the same unlock', async () => {
    const a = await learnerWithAccess(t, 'race@example.com');
    const s = await newSession(a.cookie, { goalText: 'x' });
    await step(a.cookie, s.id, 'plan').expect(200);
    const view = async () => (await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body;
    expect((await view()).unlocked).toEqual({ focus: false });
    const b = (await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind: 'focus', minutes: 25 }).expect(200)).body as { id: string };
    expect((await view()).unlocked.focus).toBe(false); // a running block unlocks nothing
    const plannedEndAt = new Date(Date.now() - 1000);
    await t.prisma.focusBlock.update({ where: { id: b.id }, data: { startedAt: new Date(plannedEndAt.getTime() - 25 * 60_000), plannedEndAt } });
    // the very first transition races: the row lock queues them, exactly one writes
    const results = await Promise.all([1, 2, 3, 4].map(() => postAs(t, a.cookie, `${A}/me/blocks/${b.id}/finish`)));
    expect(results.every((r) => r.status === 200 && r.body.state === 'completed' && r.body.outcome === 'completed')).toBe(true);
    expect(await t.prisma.focusBlock.count({ where: { sessionId: s.id, completedAt: { not: null } } })).toBe(1);
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id: b.id } })).completedAt!.getTime()).toBe(plannedEndAt.getTime());
    expect((await view()).unlocked).toEqual({ focus: true }); // the same rule `completeStep` applies
    await step(a.cookie, s.id, 'focus').expect(200);
    expect((await view()).unlocked.focus).toBe(true); // still true once the step is recorded
  });

  it('a block cancelled under a minute does not unlock, and a break never does', async () => {
    const a = await learnerWithAccess(t, 'nounlock@example.com');
    const s = await newSession(a.cookie, { goalText: 'x' });
    await step(a.cookie, s.id, 'plan').expect(200);
    const b = (await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind: 'focus', minutes: 25 }).expect(200)).body as { id: string };
    await postAs(t, a.cookie, `${A}/me/blocks/${b.id}/finish`).expect(200); // cancelled: under a minute
    const brk = (await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/blocks`).send({ kind: 'break', minutes: 5 }).expect(200)).body as { id: string };
    await t.prisma.focusBlock.update({ where: { id: brk.id }, data: { startedAt: new Date(Date.now() - 6 * 60_000), plannedEndAt: new Date(Date.now() - 1000) } });
    await postAs(t, a.cookie, `${A}/me/blocks/${brk.id}/finish`).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body.unlocked).toEqual({ focus: false });
  });

  it('the database refuses a later step without the earlier ones', async () => {
    const a = await learnerWithAccess(t, 'db@example.com');
    const s = await newSession(a.cookie);
    await expect(t.prisma.studySession.update({ where: { id: s.id }, data: { reflectDoneAt: new Date() } })).rejects.toThrow(/check/i);
  });
});

describe('onboarding (slice E6)', () => {
  it('two questions are enough; the goal lands on the private profile; earlier answers survive', async () => {
    const a = await learnerWithAccess(t, 'ob@example.com');
    await postAs(t, a.cookie, `${A}/me/onboarding`).send({ plainReading: true, focusMinutes: 50, weeklySessionTarget: 5, experienceLevel: 'some_experience' }).expect(200); // the old four answers
    const res = (await postAs(t, a.cookie, `${A}/me/onboarding`).send({ experienceLevel: 'new_to_tech', learningGoal: 'Build a small API' }).expect(200)).body;
    expect(res).toMatchObject({ onboardingCompleted: true, startHere: true, plainReading: true, focusMinutes: 50, weeklySessionTarget: 5, experienceLevel: 'new_to_tech' });
    expect((await getAs(t, a.cookie, `${A}/me/profile`).expect(200)).body.learningGoal).toBe('Build a small API');
  });
  it('a first-time learner gets the defaults for everything not asked', async () => {
    const a = await learnerWithAccess(t, 'ob2@example.com');
    expect((await postAs(t, a.cookie, `${A}/me/onboarding`).send({ experienceLevel: 'working_developer' }).expect(200)).body).toMatchObject({ plainReading: false, focusMinutes: 25, breakMinutes: 5, weeklySessionTarget: 3, startHere: false });
    await postAs(t, a.cookie, `${A}/me/onboarding`).send({ experienceLevel: 'guru' }).expect(400);
    await postAs(t, a.cookie, `${A}/me/onboarding`).send({ experienceLevel: 'new_to_tech', learningGoal: 'x'.repeat(281) }).expect(400);
  });
});

describe('logging a session records the lesson as viewed and runs the shared completion rule', () => {
  const progress = (userId: string, lessonId: string) => t.prisma.lessonProgress.findFirst({ where: { userId, lessonId } });
  const lessonA = () => t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
  const complete = (cookie: string, id: string) => postAs(t, cookie, `${A}/me/sessions/${id}/complete`);

  it('viewed is recorded once; a retried log is a no-op; the lesson stays open and the session view says so', async () => {
    const a = await learnerWithAccess(t, 'viewed@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    expect(await progress(a.userId, lesson.id)).toBeNull();
    const first = (await complete(a.cookie, s.id).expect(200)).body;
    expect(first.lesson).toMatchObject({ courseSlug: 'demo-course', slug: 'lesson-a', viewed: true, understood: false, completed: false });
    const row = await progress(a.userId, lesson.id);
    expect(row).toMatchObject({ status: 'in_progress' });
    expect(row!.firstViewedAt).not.toBeNull();
    await complete(a.cookie, s.id).expect(200); // retry
    expect((await progress(a.userId, lesson.id))!.firstViewedAt!.getTime()).toBe(row!.firstViewedAt!.getTime());
    expect(await t.prisma.progressEvent.count({ where: { userId: a.userId, lessonId: lesson.id, type: 'viewed' } })).toBe(1);
  });

  it('an own session (no lesson) writes no lesson progress', async () => {
    const a = await learnerWithAccess(t, 'ownlog@example.com');
    const s = await newSession(a.cookie, { goalText: 'x' });
    await markStepsDone(t, s.id);
    const body = (await complete(a.cookie, s.id).expect(200)).body;
    expect(body.lesson).toBeNull();
    expect(await t.prisma.lessonProgress.count({ where: { userId: a.userId } })).toBe(0);
  });

  it('viewed by the session + quiz passed + understood completes the lesson, and week.next moves on', async () => {
    const a = await learnerWithAccess(t, 'advance@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    const before = (await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.next;
    expect(before.lessonSlug).toBe('lesson-a');
    await markStepsDone(t, s.id);
    await complete(a.cookie, s.id).expect(200);
    const vid = await currentVersionId(t, 'lesson-a');
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(201);
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.next.lessonSlug).toBe('lesson-a'); // not understood yet
    const res = (await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'understood' }).expect(200)).body;
    expect(res).toMatchObject({ completed: true });
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s.id}`).expect(200)).body.lesson.completed).toBe(true);
    const after = (await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.next;
    expect(after?.lessonSlug).not.toBe('lesson-a');
  });

  it('a session log racing a quiz submit for the same lesson neither deadlocks nor completes twice', async () => {
    const a = await learnerWithAccess(t, 'race@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'understood' }).expect(200);
    const vid = await currentVersionId(t, 'lesson-a');
    const answers = await answersFor(t, vid, 'correct');
    const calls = await Promise.all([
      complete(a.cookie, s.id),
      postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, answers)),
      complete(a.cookie, s.id),
      postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, answers)),
    ]);
    expect(calls.map((r) => r.status).filter((c) => c >= 500)).toEqual([]);
    expect(calls[0]!.status).toBe(200);
    expect(await t.prisma.progressEvent.count({ where: { userId: a.userId, lessonId: lesson.id, type: 'completed' } })).toBe(1);
    expect(await t.prisma.progressEvent.count({ where: { userId: a.userId, lessonId: lesson.id, type: 'viewed' } })).toBe(1);
    expect((await progress(a.userId, lesson.id))!.status).toBe('completed');
  });
});

describe('the Reflect box ("I could explain this to someone") is the lesson\'s understood, through the one shared rule', () => {
  const lessonA = () => t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
  const progress = (userId: string, lessonId: string) => t.prisma.lessonProgress.findFirst({ where: { userId, lessonId } });
  const log = (cookie: string, id: string, body?: Record<string, unknown>) => postAs(t, cookie, `${A}/me/sessions/${id}/complete`).send(body ?? {});

  it('understood + passed quiz + logging completes the lesson and week.next advances', async () => {
    const a = await learnerWithAccess(t, 'reflect-ok@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    const vid = await currentVersionId(t, 'lesson-a');
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(201);
    const body = (await log(a.cookie, s.id, { understood: true }).expect(200)).body;
    expect(body.lesson).toMatchObject({ viewed: true, understood: true, completed: true });
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.next?.lessonSlug).not.toBe('lesson-a');
    expect(await t.prisma.progressEvent.count({ where: { userId: a.userId, lessonId: lesson.id, type: 'completed' } })).toBe(1);
  });

  it('a failed quiz: the session logs, understood is recorded, the lesson stays open', async () => {
    const a = await learnerWithAccess(t, 'reflect-fail@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    const vid = await currentVersionId(t, 'lesson-a');
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
    const body = (await log(a.cookie, s.id, { understood: true }).expect(200)).body;
    expect(body.lesson).toMatchObject({ viewed: true, understood: true, completed: false });
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.next?.lessonSlug).toBe('lesson-a');
  });

  it('without the box the lesson is viewed only; a retried log with it later still records understood once', async () => {
    const a = await learnerWithAccess(t, 'reflect-late@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    expect((await log(a.cookie, s.id).expect(200)).body.lesson).toMatchObject({ viewed: true, understood: false });
    await log(a.cookie, s.id, { understood: true }).expect(200); // idempotent session, evidence still lands
    await log(a.cookie, s.id, { understood: true }).expect(200);
    expect((await progress(a.userId, lesson.id))!.understoodAt).not.toBeNull();
    expect(await t.prisma.progressEvent.count({ where: { userId: a.userId, lessonId: lesson.id, type: 'understood' } })).toBe(1);
  });

  it('rejects a non-boolean understood, and another learner cannot log or mark understood on this session (404)', async () => {
    const a = await learnerWithAccess(t, 'reflect-own@example.com');
    const b = await learnerWithAccess(t, 'reflect-other@example.com');
    const lesson = await lessonA();
    const s = await newSession(a.cookie, { lessonId: lesson.id });
    await markStepsDone(t, s.id);
    await log(a.cookie, s.id, { understood: 'yes' }).expect(400);
    await log(b.cookie, s.id, { understood: true }).expect(404);
    expect(await progress(b.userId, lesson.id)).toBeNull();
  });
});
