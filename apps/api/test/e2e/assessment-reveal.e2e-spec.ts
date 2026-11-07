import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { answersFor, attemptBody, BASE, currentVersionId, getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';

/**
 * docs 03 §4, §10: a missed question must NOT disclose the correct answer or its explanation
 * until the second attempt, or an explicit, recorded "Show the answer". The SERVER enforces it.
 */
describe('assessment answer reveal', () => {
  let t: TestApp;
  const A = `${BASE}/lessons/lesson-a/assessment`;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

  async function wrongAttempt(cookie: string) {
    const vid = await currentVersionId(t, 'lesson-a');
    return (await postAs(t, cookie, `${A}/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201)).body.attempt;
  }

  it('the questions endpoint never carries answers, hints or explanations', async () => {
    const { cookie } = await learnerWithAccess(t, 'q@example.com');
    const body = JSON.stringify((await getAs(t, cookie, A).expect(200)).body);
    expect(body).not.toMatch(/isCorrect|correctOptionIds|explanationHtml|hintHtml|feedbackHtml/);
  });

  it('first wrong attempt: misconception + hint + section, but NO correct answer and NO explanation', async () => {
    const { cookie } = await learnerWithAccess(t, 'w@example.com');
    const attempt = await wrongAttempt(cookie);
    expect(attempt.revealed).toBe(false);
    expect(attempt.canReveal).toBe(true);
    for (const q of attempt.questions) {
      expect(q.correct).toBe(false);
      expect(q).not.toHaveProperty('correctOptionIds');
      expect(q).not.toHaveProperty('explanationHtml');
      expect(q.sectionRef).toBeTruthy();
    }
    const raw = JSON.stringify(attempt);
    expect(raw).toContain('Is 0 greater than 1?'); // hint
    expect(raw).not.toContain('exactly two divisors'); // the explanation states the answer
    // the SAME rule applies when the history is fetched
    const history = (await getAs(t, cookie, `${A}/attempts`).expect(200)).body.items[0];
    expect(JSON.stringify(history)).not.toContain('correctOptionIds');
  });

  it('a second attempt opens the answers for both attempts', async () => {
    const { cookie } = await learnerWithAccess(t, 'two@example.com');
    await wrongAttempt(cookie);
    const second = await wrongAttempt(cookie);
    expect(second.revealed).toBe(true);
    expect(second.number).toBe(2);
    expect(second.questions[0].correctOptionIds.length).toBeGreaterThan(0);
    expect(second.questions[0].explanationHtml).toBeTruthy();
    const history = (await getAs(t, cookie, `${A}/attempts`).expect(200)).body.items;
    expect(history.every((a: { revealed: boolean }) => a.revealed)).toBe(true);
  });

  it('"Show the answer" reveals one attempt, is recorded, and is idempotent', async () => {
    const { cookie } = await learnerWithAccess(t, 'show@example.com');
    const attempt = await wrongAttempt(cookie);
    const res = (await postAs(t, cookie, `${A}/attempts/${attempt.id}/reveal`).expect(200)).body.attempt;
    expect(res.revealed).toBe(true);
    expect(res.questions[0].correctOptionIds.length).toBeGreaterThan(0);
    await postAs(t, cookie, `${A}/attempts/${attempt.id}/reveal`).expect(200);
    expect(await t.prisma.attemptReveal.count()).toBe(1);
    const again = (await getAs(t, cookie, `${A}/attempts`).expect(200)).body.items[0];
    expect(again.revealed).toBe(true);
  });

  it("another learner cannot reveal (or learn of) someone else's attempt", async () => {
    const { cookie } = await learnerWithAccess(t, 'owner@example.com');
    const other = await learnerWithAccess(t, 'other@example.com');
    const attempt = await wrongAttempt(cookie);
    await postAs(t, other.cookie, `${A}/attempts/${attempt.id}/reveal`).expect(404);
    expect(await t.prisma.attemptReveal.count()).toBe(0);
    await postAs(t, cookie, `${A}/attempts/not-a-uuid/reveal`).expect(400);
  });

  it('reveals are append-only (the database refuses to change or delete them)', async () => {
    const { cookie } = await learnerWithAccess(t, 'imm@example.com');
    const attempt = await wrongAttempt(cookie);
    await postAs(t, cookie, `${A}/attempts/${attempt.id}/reveal`).expect(200);
    await expect(t.prisma.attemptReveal.deleteMany()).rejects.toThrow();
  });

  it('a passed attempt shows everything; the idempotent replay obeys the same gate', async () => {
    const { cookie } = await learnerWithAccess(t, 'pass@example.com');
    const vid = await currentVersionId(t, 'lesson-a');
    const wrong = attemptBody(vid, await answersFor(t, vid, 'wrong'));
    const first = await postAs(t, cookie, `${A}/attempts`).send(wrong).expect(201);
    const replay = await postAs(t, cookie, `${A}/attempts`).send(wrong).expect(200);
    expect(JSON.stringify(replay.body.attempt)).not.toContain('correctOptionIds');
    expect(replay.body.attempt.id).toBe(first.body.attempt.id);
    const ok = (await postAs(t, cookie, `${A}/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'correct'))).expect(201)).body.attempt;
    expect(ok.passed).toBe(true);
    expect(ok.revealed).toBe(true);
  });
});

describe('notebook content published through the pipeline', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

  it('serves retrieval/margin/project markup, the guide link and the capstone milestone link', async () => {
    const { cookie } = await learnerWithAccess(t, 'nb@example.com');
    const lesson = (await getAs(t, cookie, `${BASE}/lessons/lesson-a`).expect(200)).body.lesson;
    expect(lesson.bodyHtml).toContain('<details class="retrieval-reveal">');
    expect(lesson.bodyHtml).toContain('class="margin-note"');
    expect(lesson.bodyHtml).toContain('data-milestone="design"');
    expect(lesson.bodyHtml).not.toContain('__capstone__'); // placeholder is never served
    expect(lesson.setupGuide).toEqual({ slug: 'demo-guide', title: 'Demo setup guide' });
    const guide = (await getAs(t, cookie, '/api/v1/learn/guides/demo-guide').expect(200)).body;
    expect(guide.platforms.find((p: { id: string }) => p.id === 'other-os').verified).toBe(false);
    expect(guide.bodyHtml).toContain('Do the thing');
  });

  it('guides are 404 for a learner with no linking enrolment', async () => {
    const { cookie } = await learnerWithAccess(t, 'noguide@example.com', false);
    await getAs(t, cookie, '/api/v1/learn/guides/demo-guide').expect(404);
  });

  it('keeps html:false: raw HTML inside the new containers is escaped', async () => {
    const { createRenderer } = await import('../../src/modules/academy/content/markdown-renderer.js');
    const r = await createRenderer();
    const out = r.renderBlock('::: margin <img src=x onerror=alert(1)>\n<script>alert(1)</script>\n:::\n').html;
    expect(out).not.toContain('<script>');
    expect(out).not.toContain('<img');
    expect(out).toContain('&lt;script&gt;');
  });

  it('rejects malformed containers at publish time', async () => {
    const { createRenderer, MarkdownContentError } = await import('../../src/modules/academy/content/markdown-renderer.js');
    const r = await createRenderer();
    expect(() => r.renderBlock('::: retrieval\nNo split here.\n:::\n')).toThrow(MarkdownContentError);
    expect(() => r.renderBlock('::: project milestone=nonsense\nx\n:::\n')).toThrow(MarkdownContentError);
    expect(() => r.renderBlock('::: project\nx\n:::\n')).toThrow(MarkdownContentError);
    expect(r.renderBlock('::: project milestone=release\nx\n:::\n').milestones).toEqual(['release']);
  });

  it('dashboard separates assessment evidence from progress and lists what to revisit', async () => {
    const { cookie } = await learnerWithAccess(t, 'dash@example.com');
    const vid = await currentVersionId(t, 'lesson-a');
    await postAs(t, cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(vid, await answersFor(t, vid, 'wrong'))).expect(201);
    const d = (await getAs(t, cookie, '/api/v1/learn/dashboard').expect(200)).body;
    expect(d.evidence[0]).toMatchObject({ lessonSlug: 'lesson-a', attempts: 1, latest: { passed: false } });
    expect(d.revisit[0]).toMatchObject({ lessonSlug: 'lesson-a', reason: 'latest_not_passed' });
    expect(d.next.outcomes.length).toBeGreaterThan(0);
    expect(d.path.outcome).toBeTruthy();
  });
});
