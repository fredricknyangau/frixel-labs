import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AccessAdminService } from '../../src/modules/academy/services/access-admin.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { copyFixture, editFile } from '../support/content.js';
import { get } from '../support/http.js';
import { answersFor, attemptBody, BASE, completeLesson, currentVersionId, getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';

describe('academy learner API', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await publishFixture(t);
  });

  describe('access control (404, never 403)', () => {
    it('requires authentication', async () => {
      await get(t.app, '/api/v1/learn/dashboard').expect(401);
      await get(t.app, `${BASE}`).expect(401);
    });

    it('a user who is NOT enrolled gets 404 on outline, body, assessment, attempts and progress', async () => {
      const { cookie } = await learnerWithAccess(t, 'outsider@example.com', false);
      await getAs(t, cookie, BASE).expect(404);
      await getAs(t, cookie, `${BASE}/lessons/lesson-a`).expect(404);
      await getAs(t, cookie, `${BASE}/lessons/lesson-a/assessment`).expect(404);
      await getAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).expect(404);
      const vid = await currentVersionId(t, 'lesson-a');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, {})).expect(404);
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(404);
      expect((await getAs(t, cookie, '/api/v1/learn/dashboard').expect(200)).body.courses).toEqual([]);
    });

    it('revoking access returns 404 again but keeps progress; re-granting restores it', async () => {
      const { userId, cookie } = await learnerWithAccess(t, 'a@example.com');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
      const admin = t.app.get(AccessAdminService, { strict: false });
      await admin.revoke(userId, 'demo-course');
      await getAs(t, cookie, BASE).expect(404);
      expect(await t.prisma.lessonProgress.count()).toBe(1);
      await admin.grant(userId, 'demo-course', 'test');
      const outline = (await getAs(t, cookie, BASE).expect(200)).body;
      expect(outline.modules[0].lessons[0].state).toBe('in_progress');
      expect(await t.prisma.enrolment.count()).toBe(1);
    });

    it("user A cannot see user B's progress or attempts, or reuse B's attempt id", async () => {
      const a = await learnerWithAccess(t, 'a@example.com');
      const b = await learnerWithAccess(t, 'b@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const bAttempt = attemptBody(vid, await answersFor(t, vid, 'correct'));
      await postAs(t, b.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(bAttempt).expect(201);
      await postAs(t, b.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);

      expect((await getAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).expect(200)).body.items).toEqual([]);
      expect((await getAs(t, a.cookie, BASE).expect(200)).body.modules[0].lessons[0].state).toBe('not_started');
      // replaying B's idempotency key must NOT return B's data
      const steal = await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send({ ...bAttempt, answers: await answersFor(t, vid, 'wrong') });
      expect(steal.status).toBe(409);
      expect(JSON.stringify(steal.body)).not.toContain('score');
      expect(await t.prisma.assessmentAttempt.count()).toBe(1);
    });
  });

  describe('navigation, prerequisites and resume', () => {
    it('dashboard and outline show states, estimates and a resume pointer', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const dash = (await getAs(t, cookie, '/api/v1/learn/dashboard').expect(200)).body;
      expect(dash.courses[0]).toMatchObject({ slug: 'demo-course', progress: { completed: 0, total: 3 }, state: 'not_started' });
      expect(dash.continue).toMatchObject({ courseSlug: 'demo-course', lessonSlug: 'lesson-a' });

      const o = (await getAs(t, cookie, BASE).expect(200)).body;
      expect(o.modules[0].lessons.map((l: { slug: string; state: string }) => [l.slug, l.state])).toEqual([
        ['lesson-a', 'not_started'], ['lesson-b', 'locked'], ['lesson-c', 'locked'],
      ]);
      expect(o.modules[0].lessons[1].requires).toEqual([{ slug: 'lesson-a', title: 'Lesson A' }]);
      expect(o.roadmap[0].nodes[0]).toMatchObject({ slug: 'demo-course', current: true, state: 'not_started' });
      expect(o.resume.lessonSlug).toBe('lesson-a');
    });

    it('path order: with no authored prerequisites, lesson 2 is locked until lesson 1 is complete (403 lesson_locked)', async () => {
      const { cookie, userId } = await learnerWithAccess(t, 'order@example.com');
      await t.prisma.prerequisite.deleteMany({ where: { lessonId: { not: null } } }); // course authored without requires: only path order applies
      const locked = await getAs(t, cookie, `${BASE}/lessons/lesson-b`).expect(403);
      expect(locked.body.error).toMatchObject({ code: 'lesson_locked', details: { lesson: { slug: 'lesson-a', title: 'Lesson A' } } });
      await postAs(t, cookie, `${BASE}/lessons/lesson-b/progress`).send({ action: 'viewed' }).expect(403);
      expect(await t.prisma.lessonProgress.count({ where: { userId } })).toBe(0); // the refused event wrote nothing
      const outline = (await getAs(t, cookie, BASE).expect(200)).body;
      expect(outline.modules[0].lessons.map((l: { state: string }) => l.state)).toEqual(['not_started', 'locked', 'locked']);
      expect(outline.modules[0].lessons[1].requires).toEqual([{ slug: 'lesson-a', title: 'Lesson A' }]);
      await completeLesson(t, cookie, 'lesson-a');
      await getAs(t, cookie, `${BASE}/lessons/lesson-b`).expect(200);
      await getAs(t, cookie, `${BASE}/lessons/lesson-c`).expect(403); // c still waits for b
    });

    it('path order never takes work away: progress past a lock keeps that lesson open', async () => {
      const { cookie, userId } = await learnerWithAccess(t, 'keeps@example.com');
      await t.prisma.prerequisite.deleteMany({ where: { lessonId: { not: null } } });
      const c = await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-c' } });
      await t.prisma.lessonProgress.create({ data: { userId, lessonId: c.id, status: 'in_progress', firstViewedAt: new Date(), lastViewedAt: new Date() } });
      await getAs(t, cookie, `${BASE}/lessons/lesson-b`).expect(200);
      await getAs(t, cookie, `${BASE}/lessons/lesson-c`).expect(200);
    });

    it('locked lessons cannot be read, assessed or completed (403 lesson_locked, listing what to finish)', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const body = await getAs(t, cookie, `${BASE}/lessons/lesson-b`).expect(403);
      expect(body.body.error.code).toBe('lesson_locked');
      expect(body.body.error.details.lessons).toEqual([{ slug: 'lesson-a', title: 'Lesson A' }]);
      await getAs(t, cookie, `${BASE}/lessons/lesson-b/assessment`).expect(403);
      await postAs(t, cookie, `${BASE}/lessons/lesson-b/progress`).send({ action: 'understood' }).expect(403);
      const vid = await currentVersionId(t, 'lesson-b');
      await postAs(t, cookie, `${BASE}/lessons/lesson-b/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(403);
      expect(await t.prisma.assessmentAttempt.count()).toBe(0);
    });

    it('completing a lesson unlocks the next and moves resume; completion is never erased', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await completeLesson(t, cookie, 'lesson-a');
      const o = (await getAs(t, cookie, BASE).expect(200)).body;
      expect(o.modules[0].lessons.map((l: { state: string }) => l.state)).toEqual(['completed', 'not_started', 'locked']);
      expect(o.resume.lessonSlug).toBe('lesson-b');
      expect(o.progress).toEqual({ completed: 1, total: 3 });
      await getAs(t, cookie, `${BASE}/lessons/lesson-b`).expect(200);

      // revisiting a completed lesson does not un-complete it
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
      expect((await getAs(t, cookie, `${BASE}/lessons/lesson-a`).expect(200)).body.progress.status).toBe('completed');
      const row = await t.prisma.lessonProgress.findFirstOrThrow({ where: { lesson: { slug: 'lesson-a' } } });
      await expect(t.prisma.lessonProgress.update({ where: { id: row.id }, data: { firstCompletedAt: null } })).rejects.toThrow(/write-once/);
    });

    it('resume prefers the in-progress lesson and survives a "second browser"', async () => {
      const a = await learnerWithAccess(t, 'a@example.com');
      await completeLesson(t, a.cookie, 'lesson-a');
      await postAs(t, a.cookie, `${BASE}/lessons/lesson-b/progress`).send({ action: 'viewed' }).expect(200);
      // a different session (another browser) sees the same state
      const { loginCookie } = await import('../support/http.js');
      const second = await loginCookie(t, 'a@example.com');
      const dash = (await getAs(t, second, '/api/v1/learn/dashboard').expect(200)).body;
      expect(dash.continue.lessonSlug).toBe('lesson-b');
      expect(dash.courses[0].progress.completed).toBe(1);
    });
  });

  describe('lesson body and progress rules', () => {
    it('returns the body, outcomes, summary, next step and nav only after access checks', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const res = (await getAs(t, cookie, `${BASE}/lessons/lesson-a`).expect(200)).body;
      expect(res.lesson.bodyHtml).toContain('what-is-prime');
      expect(res.lesson.outcomes).toHaveLength(2);
      expect(res.lesson.reviewStatus).toBe('draft');
      expect(res.previous).toBeNull();
      expect(res.next.slug).toBe('lesson-b');
      expect(res.assessment).toMatchObject({ questionCount: 3, passMarkPercent: 100 });
    });

    it('"understood" before "viewed" is rejected; viewing alone does not complete', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await postAs(t, cookie, `${BASE}/lessons/lesson-c/progress`).send({ action: 'viewed' }).expect(403); // c is locked
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'understood' }).expect(409);
      const v = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200)).body;
      expect(v).toMatchObject({ status: 'in_progress', viewed: true, completed: false });
    });

    it('with an assessment, "understood" alone does not complete: a PASSED attempt is also required', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' });
      const u = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'understood' }).expect(200)).body;
      expect(u.completed).toBe(false);
      const vid = await currentVersionId(t, 'lesson-a');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
      expect((await getAs(t, cookie, `${BASE}/lessons/lesson-a`)).body.progress.status).toBe('in_progress');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(201);
      expect((await getAs(t, cookie, `${BASE}/lessons/lesson-a`)).body.progress.status).toBe('completed');
    });

    it('a lesson without an assessment completes on view + understood', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await completeLesson(t, cookie, 'lesson-a');
      await completeLesson(t, cookie, 'lesson-b');
      const r = await completeLesson(t, cookie, 'lesson-c');
      expect(r.body.completed).toBe(true);
      expect(await t.prisma.progressEvent.count({ where: { type: 'completed' } })).toBe(3);
    });

    it('concurrent identical progress requests do not duplicate events', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await Promise.all(Array.from({ length: 6 }, () => postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' })));
      expect(await t.prisma.progressEvent.count({ where: { type: 'viewed' } })).toBe(1);
      expect(await t.prisma.lessonProgress.count()).toBe(1);
    });

    it('rejects unknown progress actions', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'completed' }).expect(400);
    });
  });

  describe('assessments', () => {
    it('serves questions WITHOUT answers or explanations', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const res = (await getAs(t, cookie, `${BASE}/lessons/lesson-a/assessment`).expect(200)).body;
      expect(res.questions).toHaveLength(3);
      expect(res.questions.map((q: { type: string }) => q.type)).toEqual(['single_choice', 'multiple_select', 'true_false']);
      const text = JSON.stringify(res);
      expect(text).not.toMatch(/isCorrect|explanation|correctOption|Primes are greater than 1/);
    });

    it('scores every question type, reveals feedback only after submission, and keeps history', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const wrong = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201)).body.attempt;
      expect(wrong).toMatchObject({ score: 0, maxScore: 3, percent: 0, passed: false });
      expect(wrong.questions[0]).toMatchObject({ correct: false });
      // First wrong attempt: the answer and its explanation are withheld (docs 03 §10); see assessment-reveal.e2e-spec.ts.
      expect(wrong.questions[0]).not.toHaveProperty('explanationHtml');
      expect(wrong.questions[0]).not.toHaveProperty('correctOptionIds');
      expect(wrong.questions[0].sectionRef).toBe('what-is-prime');

      const right = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(201)).body.attempt;
      expect(right).toMatchObject({ score: 3, percent: 100, passed: true });

      // multiple_select is all-or-nothing: a partial selection is wrong
      const multi = await t.prisma.question.findFirstOrThrow({ where: { type: 'multiple_select', assessment: { lessonVersionId: vid } }, include: { options: true } });
      const correct = await answersFor(t, vid, 'correct');
      const partial = { ...correct, [multi.id]: [multi.options.find((o) => o.isCorrect)!.id] };
      const p = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, partial)).expect(201)).body.attempt;
      expect(p.score).toBe(2);

      const history = (await getAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).expect(200)).body;
      expect(history.page.total).toBe(3);
      expect(history.items.map((i: { score: number }) => i.score)).toEqual([2, 3, 0]); // newest first; nothing overwritten
    });

    it('scoring does not depend on option order in the request', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const answers = await answersFor(t, vid, 'correct');
      const reversed = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, [...v].reverse()]));
      const r = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, reversed)).expect(201)).body.attempt;
      expect(r.passed).toBe(true);
    });

    it('malformed answers are 400 and store nothing', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const good = await answersFor(t, vid, 'correct');
      const [firstQ] = Object.keys(good);
      const cases: unknown[] = ['text', [], null, {}, { ...good, bogus: ['x'] }, { ...good, [firstQ!]: 'not-an-array' }, { ...good, [firstQ!]: [] }, { ...good, [firstQ!]: [randomUUID()] }, { ...good, [firstQ!]: [123] }];
      for (const answers of cases) {
        const res = await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, answers));
        expect(res.status, JSON.stringify(answers)).toBe(400);
      }
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send({ id: 'not-a-uuid', lessonVersionId: vid, answers: good }).expect(400);
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send({ ...attemptBody(vid, good), score: 100 }).expect(400); // client cannot send a score
      expect(await t.prisma.assessmentAttempt.count()).toBe(0);
    });

    it('a duplicate attempt id returns the ORIGINAL result and creates nothing new', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const body = attemptBody(vid, await answersFor(t, vid, 'wrong'));
      const first = await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(body).expect(201);
      // a retry (maybe with different answers) replays the stored result
      const retry = await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send({ ...body, answers: await answersFor(t, vid, 'correct') }).expect(200);
      expect(retry.body.replayed).toBe(true);
      expect(retry.body.attempt).toEqual(first.body.attempt);
      expect(await t.prisma.assessmentAttempt.count()).toBe(1);
    });

    it('concurrent submissions with the same id create exactly one attempt', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      const body = attemptBody(vid, await answersFor(t, vid, 'correct'));
      const results = await Promise.all(Array.from({ length: 6 }, () => postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(body)));
      expect(results.every((r) => r.status === 201 || r.status === 200)).toBe(true);
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(new Set(results.map((r) => r.body.attempt.id)).size).toBe(1);
      expect(await t.prisma.assessmentAttempt.count()).toBe(1);
      expect(await t.prisma.progressEvent.count({ where: { type: 'assessment_passed' } })).toBe(1);
    });

    it('enforces attempts_allowed', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      await completeLesson(t, cookie, 'lesson-a');
      const vid = await currentVersionId(t, 'lesson-b');
      for (let i = 0; i < 3; i++) await postAs(t, cookie, `${BASE}/lessons/lesson-b/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
      const fourth = await postAs(t, cookie, `${BASE}/lessons/lesson-b/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct')));
      expect(fourth.status).toBe(409);
    });

    it('attempts cannot be modified or deleted in the database', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const vid = await currentVersionId(t, 'lesson-a');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
      const attempt = await t.prisma.assessmentAttempt.findFirstOrThrow();
      await expect(t.prisma.assessmentAttempt.update({ where: { id: attempt.id }, data: { passed: true } })).rejects.toThrow(/immutable/);
      await expect(t.prisma.assessmentAttempt.delete({ where: { id: attempt.id } })).rejects.toThrow(/immutable/);
    });

    it('republishing does not change old attempts, and an old version can still be submitted', async () => {
      const { cookie } = await learnerWithAccess(t, 'a@example.com');
      const v1 = await currentVersionId(t, 'lesson-a');
      const old = (await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(v1, await answersFor(t, v1, 'correct'))).expect(201)).body.attempt;

      // change the quiz (make the prompt different and flip which option is correct)
      const dir = await copyFixture();
      await editFile(dir, 'courses/demo-course/lessons/lesson-a.md', (s) =>
        s.replace('Which of these is a prime number?', 'Which of these is NOT prime?').replace('- { text: "7", correct: true }', '- { text: "7" }').replace('- { text: "4", why:', '- { text: "4", correct: true, why:'));
      await (await import('../support/learn.js')).publishFixture(t, dir);
      const v2 = await currentVersionId(t, 'lesson-a');
      expect(v2).not.toBe(v1);

      const stored = await t.prisma.assessmentAttempt.findUniqueOrThrow({ where: { id: old.id } });
      expect(stored).toMatchObject({ lessonVersionId: v1, score: 3, passed: true });
      // the learner can still be scored against the version they were shown
      const late = await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(v1, await answersFor(t, v1, 'correct'))).expect(201);
      expect(late.body.attempt.passed).toBe(true);
      // and the new version is served to new readers
      expect((await getAs(t, cookie, `${BASE}/lessons/lesson-a/assessment`).expect(200)).body.lessonVersionId).toBe(v2);
      // a version that belongs to another lesson is rejected
      const other = await currentVersionId(t, 'lesson-b');
      await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(other, {})).expect(400);
    });
  });
});
