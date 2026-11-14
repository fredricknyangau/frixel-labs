import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post } from '../support/http.js';
import { answersFor, attemptBody, BASE, completeSessions, currentVersionId, getAs, learnerWithAccess, markStepsDone, postAs, publishFixture } from '../support/learn.js';
import request from 'supertest';

const A = '/api/v1/academy';
const putAs = (t: TestApp, cookie: string, path: string) => request(t.app.getHttpServer()).put(path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);
const delAs = (t: TestApp, cookie: string, path: string) => request(t.app.getHttpServer()).delete(path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);

describe('academy v2 study API', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

  it('requires a session for everything', async () => {
    for (const path of ['/me/preferences', '/me/sessions', '/me/journal', '/me/review', '/me/week', '/me/setup-progress', '/methods']) {
      await get(t.app, `${A}${path}`).expect(401);
    }
    await post(t.app, `${A}/me/sessions`).send({}).expect(401);
  });

  it('preferences: defaults without writing, validated updates, idempotent onboarding', async () => {
    const { cookie } = await learnerWithAccess(t, 'p@example.com');
    const d = (await getAs(t, cookie, `${A}/me/preferences`).expect(200)).body;
    expect(d).toMatchObject({ plainReading: false, paperTheme: 'cream', focusMinutes: 25, breakMinutes: 5, weeklySessionTarget: 3, onboardingCompleted: false, defaultMethod: null });
    expect(await t.prisma.learnerPreference.count()).toBe(0);
    await putAs(t, cookie, `${A}/me/preferences`).send({ focusMinutes: 4 }).expect(400); // ADR-0024: any whole minute 5-120
    await putAs(t, cookie, `${A}/me/preferences`).send({ focusMinutes: 121 }).expect(400);
    await putAs(t, cookie, `${A}/me/preferences`).send({ weeklySessionTarget: 29 }).expect(400);
    await putAs(t, cookie, `${A}/me/preferences`).send({ defaultMethodSlug: 'nope' }).expect(400);
    await putAs(t, cookie, `${A}/me/preferences`).send({ plainReading: true, paperTheme: 'graph', defaultMethodSlug: 'retrieval' }).expect(200);
    const body = { plainReading: false, focusMinutes: 12, weeklySessionTarget: 5, experienceLevel: 'new_to_tech' };
    const first = (await postAs(t, cookie, `${A}/me/onboarding`).send(body).expect(200)).body;
    expect(first).toMatchObject({ plainReading: false, focusMinutes: 12, onboardingCompleted: true, startHere: true });
    const at = (await t.prisma.learnerPreference.findFirstOrThrow()).onboardingCompletedAt;
    await postAs(t, cookie, `${A}/me/onboarding`).send(body).expect(200);
    expect((await t.prisma.learnerPreference.findFirstOrThrow()).onboardingCompletedAt).toEqual(at); // first completion kept
    expect(await t.prisma.learnerPreference.count()).toBe(1);
    await postAs(t, cookie, `${A}/me/onboarding`).send({ ...body, experienceLevel: 'wizard' }).expect(400);
  });

  it('sessions: plan with every step optional, lifecycle, abandon without penalty, ownership', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com', false);
    const lesson = await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
    const bare = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    expect(bare).toMatchObject({ status: 'planned', goalText: '', activeBlock: null });
    const planned = (await postAs(t, a.cookie, `${A}/me/sessions`).send({ lessonId: lesson.id, goalText: 'Understand keys', outcomeKeys: [0], plannedMinutes: 50 }).expect(201)).body;
    expect(planned).toMatchObject({ lessonId: lesson.id, plannedMinutes: 50 });
    await postAs(t, a.cookie, `${A}/me/sessions`).send({ goalText: 'x'.repeat(501) }).expect(400);
    await postAs(t, a.cookie, `${A}/me/sessions`).send({ plannedMinutes: 4 }).expect(400);
    await postAs(t, a.cookie, `${A}/me/sessions`).send({ plannedMinutes: 241 }).expect(400);
    await postAs(t, b.cookie, `${A}/me/sessions`).send({ lessonId: lesson.id }).expect(404); // not enrolled
    const s = `${A}/me/sessions/${planned.id}`;
    expect((await postAs(t, a.cookie, `${s}/start`).expect(200)).body.status).toBe('active');
    expect((await postAs(t, a.cookie, `${s}/start`).expect(200)).body.status).toBe('active'); // idempotent
    await postAs(t, a.cookie, `${s}/complete`).expect(409); // the steps are not done yet (slice E7)
    await markStepsDone(t, planned.id);
    expect((await postAs(t, a.cookie, `${s}/complete`).expect(200)).body.status).toBe('completed');
    await postAs(t, a.cookie, `${s}/complete`).expect(200);
    await postAs(t, a.cookie, `${s}/abandon`).expect(409);
    expect((await postAs(t, a.cookie, `${A}/me/sessions/${bare.id}/abandon`).expect(200)).body.status).toBe('abandoned');
    // other learner: 404 on every verb
    await getAs(t, b.cookie, s).expect(404);
    await postAs(t, b.cookie, `${s}/start`).expect(404);
    await postAs(t, b.cookie, `${s}/blocks`).send({ kind: 'focus' }).expect(404);
    expect((await getAs(t, b.cookie, `${A}/me/sessions`).expect(200)).body.items).toHaveLength(0);
    await getAs(t, a.cookie, `${A}/me/sessions/not-a-uuid`).expect(400);
  });

  it('focus blocks: server-authoritative time, one open block per user across devices, pause/resume, no early completion', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const other = await learnerWithAccess(t, 'o@example.com', false);
    const s1 = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    const s2 = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    await postAs(t, a.cookie, `${A}/me/sessions/${s1.id}/blocks`).send({ kind: 'focus', minutes: 4 }).expect(400);
    const block = (await postAs(t, a.cookie, `${A}/me/sessions/${s1.id}/blocks`).send({ kind: 'focus' }).expect(200)).body;
    expect(block).toMatchObject({ kind: 'focus', state: 'running' });
    expect(block.remainingMs).toBeGreaterThan(24 * 60_000);
    expect((await getAs(t, a.cookie, `${A}/me/sessions/${s1.id}`).expect(200)).body.status).toBe('active'); // block activates the session
    // a retry on the same session is idempotent; a second device on ANOTHER session is refused
    expect((await postAs(t, a.cookie, `${A}/me/sessions/${s1.id}/blocks`).send({ kind: 'focus' }).expect(200)).body.id).toBe(block.id);
    await postAs(t, a.cookie, `${A}/me/sessions/${s2.id}/blocks`).send({ kind: 'focus' }).expect(409);
    // truly concurrent starts: exactly one block ever exists
    await t.prisma.focusBlock.deleteMany();
    const results = await Promise.all([s1.id, s2.id, s1.id, s2.id].map((id) => postAs(t, a.cookie, `${A}/me/sessions/${id}/blocks`).send({ kind: 'focus' })));
    expect(results.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1);
    expect(results.every((r) => [200, 409].includes(r.status))).toBe(true);
    expect(await t.prisma.focusBlock.count({ where: { completedAt: null, cancelledAt: null } })).toBe(1);
    const open = await t.prisma.focusBlock.findFirstOrThrow();
    // the client cannot declare a duration: the removed /complete endpoint no longer exists
    await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/complete`).expect(404);
    // pause freezes, resume extends the planned end by the paused time
    const paused = (await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/pause`).expect(200)).body;
    expect(paused.state).toBe('paused');
    await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/pause`).expect(200); // idempotent
    await t.prisma.focusBlock.update({ where: { id: open.id }, data: { pausedAt: new Date(Date.now() - 60_000) } }); // pretend 60 s passed
    const before = (await t.prisma.focusBlock.findUniqueOrThrow({ where: { id: open.id } })).plannedEndAt.getTime();
    const resumed = (await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/resume`).expect(200)).body;
    expect(resumed.state).toBe('running');
    const after = (await t.prisma.focusBlock.findUniqueOrThrow({ where: { id: open.id } }));
    expect(after.plannedEndAt.getTime() - before).toBeGreaterThanOrEqual(59_000);
    expect(Number(after.pausedTotalMs)).toBeGreaterThanOrEqual(59_000);
    // the time really passes (server clock): then it can be completed, and a break can start
    await t.prisma.focusBlock.update({ where: { id: open.id }, data: { startedAt: new Date(Date.now() - 26 * 60_000), plannedEndAt: new Date(Date.now() - 1000) } });
    const done = (await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/finish`).expect(200)).body;
    expect(done.state).toBe('completed');
    await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/finish`).expect(200); // idempotent
    await postAs(t, a.cookie, `${A}/me/blocks/${open.id}/cancel`).expect(409);
    const brk = (await postAs(t, a.cookie, `${A}/me/sessions/${open.sessionId}/blocks`).send({ kind: 'break' }).expect(200)).body;
    expect(brk).toMatchObject({ kind: 'break', state: 'running' });
    expect((await getAs(t, a.cookie, `${A}/me/blocks/current`).expect(200)).body.block.id).toBe(brk.id);
    expect((await postAs(t, a.cookie, `${A}/me/blocks/${brk.id}/cancel`).expect(200)).body.state).toBe('cancelled');
    // ownership
    await postAs(t, other.cookie, `${A}/me/blocks/${open.id}/pause`).expect(404);
    await postAs(t, other.cookie, `${A}/me/blocks/${brk.id}/cancel`).expect(404);
    // ending a session closes its open block
    const live = (await postAs(t, a.cookie, `${A}/me/sessions/${s2.id}/blocks`).send({ kind: 'focus', minutes: 12 }).expect(200)).body;
    await markStepsDone(t, s2.id);
    await postAs(t, a.cookie, `${A}/me/sessions/${s2.id}/complete`).expect(200);
    expect((await t.prisma.focusBlock.findUniqueOrThrow({ where: { id: live.id } })).cancelledAt).not.toBeNull();
    await postAs(t, a.cookie, `${A}/me/sessions/${s2.id}/blocks`).send({ kind: 'focus' }).expect(409); // session ended
  });

  it('methods and trials: nine methods (six evidence-based + three session modes), one trying trial per method, ratings next to quiz scores, keep sets the default', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com');
    const methods = (await getAs(t, a.cookie, `${A}/methods`).expect(200)).body.items;
    expect(methods).toHaveLength(9);
    const retrieval = methods.find((m: { slug: string }) => m.slug === 'retrieval');
    // the trial opens after three completed sessions (journey v2); the method list itself is always readable
    await completeSessions(t, a.userId, 2);
    expect((await getAs(t, a.cookie, `${A}/me/method-trials`).expect(403)).body.error).toMatchObject({ code: 'tool_locked', details: { tool: 'method', have: 2, need: 3 } });
    await postAs(t, a.cookie, `${A}/me/method-trials`).send({ methodId: retrieval.id }).expect(403);
    await completeSessions(t, a.userId, 1);
    await completeSessions(t, b.userId, 3);
    const trial = (await postAs(t, a.cookie, `${A}/me/method-trials`).send({ methodId: retrieval.id }).expect(201)).body;
    expect(trial).toMatchObject({ status: 'trying', sessionsTarget: 3, sessionsRated: 0 });
    await postAs(t, a.cookie, `${A}/me/method-trials`).send({ methodId: retrieval.id }).expect(409);
    await postAs(t, a.cookie, `${A}/me/method-trials`).send({ methodId: '0195f000-0000-7000-8000-0000000000ff' }).expect(404);
    const lesson = await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
    const session = (await postAs(t, a.cookie, `${A}/me/sessions`).send({ lessonId: lesson.id, methodId: retrieval.id }).expect(201)).body;
    await postAs(t, a.cookie, `${A}/me/sessions/${session.id}/start`).expect(200);
    const versionId = await currentVersionId(t, 'lesson-a');
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, await answersFor(t, versionId, 'correct'))).expect(201);
    const rated = (await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/feedback`).send({ sessionId: session.id, rating: 'helped' }).expect(200)).body;
    expect(rated.sessionsRated).toBe(1);
    expect(rated.sessions[0]).toMatchObject({ rating: 'helped', quiz: { attempts: 1, passed: true, bestPercent: 100 } });
    const again = (await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/feedback`).send({ sessionId: session.id, rating: 'somewhat' }).expect(200)).body;
    expect(again.sessionsRated).toBe(1); expect(again.sessions[0].rating).toBe('somewhat'); // one rating per session
    await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/feedback`).send({ sessionId: session.id, rating: 'great' }).expect(400);
    // another learner cannot touch the trial or use my session
    await postAs(t, b.cookie, `${A}/me/method-trials/${trial.id}/keep`).expect(404);
    await postAs(t, b.cookie, `${A}/me/method-trials/${trial.id}/feedback`).send({ sessionId: session.id, rating: 'helped' }).expect(404);
    expect((await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/keep`).expect(200)).body.status).toBe('kept');
    expect((await getAs(t, a.cookie, `${A}/me/preferences`).expect(200)).body.defaultMethod).toBe('retrieval');
    await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/drop`).expect(409);
    await postAs(t, a.cookie, `${A}/me/method-trials/${trial.id}/feedback`).send({ sessionId: session.id, rating: 'helped' }).expect(409); // ended
    // after it ended, the same method can be tried again
    await postAs(t, a.cookie, `${A}/me/method-trials`).send({ methodId: retrieval.id }).expect(201);
  });

  it('unlocks: each tool opens on the learner\'s own evidence, never another learner\'s', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com');
    const fresh = (await getAs(t, a.cookie, `${A}/me/unlocks`).expect(200)).body;
    expect(fresh).toEqual({
      journal: { open: false, opensWhen: 'Opens after your first study session', have: 0, need: 1 },
      review: { open: false, opensWhen: 'Opens after your first quiz', have: 0, need: 1 },
      method: { open: false, opensWhen: 'Opens after three study sessions', have: 0, need: 3 },
    });
    await completeSessions(t, b.userId, 3); // someone else's sessions open nothing for a
    expect((await getAs(t, a.cookie, `${A}/me/unlocks`).expect(200)).body.journal.open).toBe(false);
    const planned = await t.prisma.studySession.create({ data: { userId: a.userId, status: 'abandoned' } }); // only completed sessions count
    expect(planned.id).toBeTruthy();
    expect((await getAs(t, a.cookie, `${A}/me/unlocks`).expect(200)).body.journal.open).toBe(false);
    await completeSessions(t, a.userId, 1);
    const after = (await getAs(t, a.cookie, `${A}/me/unlocks`).expect(200)).body;
    expect(after.journal.open).toBe(true);
    expect(after.method).toMatchObject({ open: false, have: 1 });
    await get(t.app, `${A}/me/unlocks`).expect(401);
  });

  it('journal: owner CRUD, soft and permanent delete, and nobody else (staff included) can read it', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com');
    const staff = await createLearner(t, 'staff@example.com', { role: 'admin' });
    const staffCookie = await loginCookie(t, 'staff@example.com');
    const inst = await createLearner(t, 'inst@example.com', { role: 'instructor' });
    const instCookie = await loginCookie(t, 'inst@example.com');
    expect(staff.userId && inst.userId).toBeTruthy();
    await postAs(t, a.cookie, `${A}/me/journal`).send({}).expect(400);
    // writing stays open (the session's reflect step writes before the first session completes); reading opens after it
    const early = (await postAs(t, a.cookie, `${A}/me/journal`).send({ learned: 'first' }).expect(201)).body;
    expect((await getAs(t, a.cookie, `${A}/me/journal`).expect(403)).body.error).toMatchObject({ code: 'tool_locked', details: { tool: 'journal' } });
    await getAs(t, a.cookie, `${A}/me/journal/${early.id}`).expect(403);
    for (const id of [a.userId, b.userId, staff.userId, inst.userId]) await completeSessions(t, id, 1);
    await delAs(t, a.cookie, `${A}/me/journal/${early.id}?permanent=true`).expect(200);
    await postAs(t, a.cookie, `${A}/me/journal`).send({ learned: 'x'.repeat(2001) }).expect(400);
    const e = (await postAs(t, a.cookie, `${A}/me/journal`).send({ learned: 'UNIQUE allows many NULLs', hard: 'NULL != NULL', next: 'try it' }).expect(201)).body;
    const path = `${A}/me/journal/${e.id}`;
    expect((await getAs(t, a.cookie, path).expect(200)).body.learned).toContain('NULLs');
    expect((await putAs(t, a.cookie, path).send({ next: 'insert two NULLs' }).expect(200)).body.next).toBe('insert two NULLs');
    for (const cookie of [b.cookie, staffCookie, instCookie]) {
      await getAs(t, cookie, path).expect(404);
      await putAs(t, cookie, path).send({ learned: 'hacked' }).expect(404);
      expect((await getAs(t, cookie, `${A}/me/journal`).expect(200)).body.items).toHaveLength(0);
    }
    await delAs(t, b.cookie, path).expect(200); // idempotent, deletes nothing
    expect(await t.prisma.journalEntry.count()).toBe(1);
    expect((await t.prisma.journalEntry.findFirstOrThrow()).learned).toBe('UNIQUE allows many NULLs');
    await postAs(t, a.cookie, `${A}/me/journal`).send({ sessionId: '0195f000-0000-7000-8000-0000000000ff', learned: 'x' }).expect(404);
    await delAs(t, a.cookie, path).expect(200);
    await getAs(t, a.cookie, path).expect(404);
    expect(await t.prisma.journalEntry.count()).toBe(1); // soft-deleted row remains
    await delAs(t, a.cookie, `${path}?permanent=true`).expect(200);
    expect(await t.prisma.journalEntry.count()).toBe(0);
  });

  it('review: first-attempt misses enter the queue, scoring stays server-side, boxes move 1/3/7/14/30 days', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com');
    // review opens on the first quiz attempt (journey v2)
    expect((await getAs(t, a.cookie, `${A}/me/review`).expect(403)).body.error).toMatchObject({ code: 'tool_locked', details: { tool: 'review' } });
    const versionId = await currentVersionId(t, 'lesson-a');
    await postAs(t, b.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
    await postAs(t, b.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, await answersFor(t, versionId, 'correct'))).expect(201);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, await answersFor(t, versionId, 'wrong'))).expect(201);
    const missed = await t.prisma.reviewItem.count({ where: { userId: a.userId } });
    expect(missed).toBeGreaterThan(0);
    // a later attempt does not add more items
    await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, await answersFor(t, versionId, 'wrong'))).expect(201);
    expect(await t.prisma.reviewItem.count({ where: { userId: a.userId } })).toBe(missed);
    // not due yet (1 day)
    expect((await getAs(t, a.cookie, `${A}/me/review`).expect(200)).body).toMatchObject({ total: 0, upcoming: missed });
    await t.prisma.reviewItem.updateMany({ data: { dueAt: new Date(Date.now() - 1000) } });
    const due = (await getAs(t, a.cookie, `${A}/me/review`).expect(200)).body;
    expect(due.total).toBe(missed);
    expect(JSON.stringify(due)).not.toMatch(/isCorrect|correctOptionIds/);
    const item = due.items[0];
    const q = await t.prisma.question.findUniqueOrThrow({ where: { id: item.question.id }, include: { options: true } });
    const right = q.options.filter((o) => o.isCorrect).map((o) => o.id);
    const wrong = q.options.filter((o) => !o.isCorrect).map((o) => o.id);
    await postAs(t, b.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: right }).expect(404);
    await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: [] }).expect(400);
    const ok = (await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: right }).expect(200)).body;
    expect(ok).toMatchObject({ correct: true, box: 2 });
    expect(Math.round((new Date(ok.dueAt).getTime() - Date.now()) / 86_400_000)).toBe(3);
    // The first answer moved the box and the card is no longer due: a replay, a double tap or "miss then answer again via result" is a 409.
    await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: right }).expect(409);
    await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: [wrong[0]!] }).expect(409);
    expect((await t.prisma.reviewItem.findUniqueOrThrow({ where: { id: item.id } })).box).toBe(2);
    // A fresh due card: miss first, then a correct answer via result must be refused (retry is the way).
    await t.prisma.reviewItem.update({ where: { id: item.id }, data: { dueAt: new Date(Date.now() - 1000), box: 2 } });
    const miss = (await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: [wrong[0]!] }).expect(200)).body;
    expect(miss).toMatchObject({ correct: false, box: 1, canRetry: true });
    await postAs(t, a.cookie, `${A}/me/review/${item.id}/result`).send({ optionIds: right }).expect(409);
    expect((await t.prisma.reviewItem.findUniqueOrThrow({ where: { id: item.id } })).box).toBe(1);
    expect(miss.correctOptionIds).toBeUndefined(); // hint-first: the answer is not sent on a miss
    expect(miss.explanationHtml).toBeUndefined();
    await postAs(t, b.cookie, `${A}/me/review/${item.id}/retry`).send({ optionIds: right }).expect(404);
    const again = (await postAs(t, a.cookie, `${A}/me/review/${item.id}/retry`).send({ optionIds: [wrong[0]!] }).expect(200)).body;
    expect(again).toMatchObject({ correct: false, canRetry: true });
    expect(again.correctOptionIds).toBeUndefined();
    const shown = (await postAs(t, a.cookie, `${A}/me/review/${item.id}/retry`).send({ optionIds: [wrong[0]!], showAnswer: true }).expect(200)).body;
    expect(shown.correctOptionIds.sort()).toEqual(right.sort());
    expect((await t.prisma.reviewItem.findUniqueOrThrow({ where: { id: item.id } })).box).toBe(1); // retries never move the box
  });

  it('map, twigs, setup progress and week summary (welcome back after 7 days, no streaks)', async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const out = await learnerWithAccess(t, 'out@example.com', false);
    await getAs(t, out.cookie, `${A}/me/paths/demo-path/map`).expect(404);
    const map = (await getAs(t, a.cookie, `${A}/me/paths/demo-path/map`).expect(200)).body;
    const lessons = map.courses.flatMap((c: { lessons: unknown[] }) => c.lessons) as { id: string; slug: string; isNext: boolean; state: string; twigs: unknown[] }[];
    expect(lessons.length).toBeGreaterThan(0);
    expect(lessons.filter((l) => l.isNext)).toHaveLength(1);
    const lessonId = lessons[0]!.id;
    await postAs(t, a.cookie, `${A}/me/twigs`).send({ lessonId, text: '' }).expect(400);
    await postAs(t, a.cookie, `${A}/me/twigs`).send({ lessonId, text: 'x'.repeat(141) }).expect(400);
    await postAs(t, out.cookie, `${A}/me/twigs`).send({ lessonId, text: 'sneaky' }).expect(404);
    const twig = (await postAs(t, a.cookie, `${A}/me/twigs`).send({ lessonId, text: 'NULL is not equal to NULL' }).expect(201)).body;
    const again = (await getAs(t, a.cookie, `${A}/me/paths/demo-path/map`).expect(200)).body;
    expect(JSON.stringify(again)).toContain('NULL is not equal to NULL');
    await delAs(t, out.cookie, `${A}/me/twigs/${twig.id}`).expect(200);
    expect(await t.prisma.mapTwig.count()).toBe(1); // someone else's delete did nothing
    await delAs(t, a.cookie, `${A}/me/twigs/${twig.id}`).expect(200);
    expect(await t.prisma.mapTwig.count()).toBe(0);

    await putAs(t, a.cookie, `${A}/me/setup-progress`).send({ stepKey: 'git', done: true }).expect(200);
    await putAs(t, a.cookie, `${A}/me/setup-progress`).send({ stepKey: 'git', done: true }).expect(200);
    await putAs(t, a.cookie, `${A}/me/setup-progress`).send({ stepKey: 'Bad Key', done: true }).expect(400);
    expect((await getAs(t, a.cookie, `${A}/me/setup-progress`).expect(200)).body.done).toEqual(['git']);
    expect((await getAs(t, out.cookie, `${A}/me/setup-progress`).expect(200)).body.done).toEqual([]);
    await putAs(t, a.cookie, `${A}/me/setup-progress`).send({ stepKey: 'git', done: false }).expect(200);

    const week0 = (await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body;
    expect(week0).toMatchObject({ sessionsDone: 0, sessionTarget: 3, welcomeBack: null });
    expect(week0.next.lessonSlug).toBeTruthy();
    const s = (await postAs(t, a.cookie, `${A}/me/sessions`).send({}).expect(201)).body;
    await markStepsDone(t, s.id);
    await postAs(t, a.cookie, `${A}/me/sessions/${s.id}/complete`).expect(200);
    expect((await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body.sessionsDone).toBe(1);
    // go quiet for 8 days
    await t.prisma.studySession.updateMany({ data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } });
    const back = (await getAs(t, a.cookie, `${A}/me/week`).expect(200)).body;
    expect(back.welcomeBack).toMatchObject({ suggestedSession: { minutes: 25 } });
    expect(JSON.stringify(back)).not.toMatch(/streak|missed you|behind/i);
  });
});
