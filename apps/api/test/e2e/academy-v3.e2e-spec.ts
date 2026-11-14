import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { get, post } from '../support/http.js';
import { getAs, learnerWithAccess, markStepsDone, postAs, publishFixture } from '../support/learn.js';

const A = '/api/v1/academy';
const withAuth = (t: TestApp, method: 'put' | 'delete', cookie: string, path: string) =>
  request(t.app.getHttpServer())[method](path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);

/** Academy v3: margin notes, clarity rating, pilot feedback (S6). */
describe('academy v3 API', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); await publishFixture(t); });

  const lessonId = async () => (await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } })).id;

  it('requires a session for the new endpoints', async () => {
    const id = await lessonId();
    await get(t.app, `${A}/me/lessons/${id}/notes`).expect(401);
    await post(t.app, `${A}/me/lessons/${id}/notes`).send({ text: 'x' }).expect(401);
    await post(t.app, `${A}/me/feedback`).send({ text: 'x' }).expect(401);
    await post(t.app, `${A}/me/sessions/${randomUUID()}/clarity`).send({ rating: 3 }).expect(401);
  });

  describe('margin notes', () => {
    it('creates, lists (oldest first), edits and deletes the learner\'s own notes', async () => {
      const { cookie } = await learnerWithAccess(t, 'n@example.com');
      const id = await lessonId();
      const a = (await postAs(t, cookie, `${A}/me/lessons/${id}/notes`).send({ text: '  Examples beat adjectives  ' }).expect(201)).body;
      expect(a).toMatchObject({ lessonId: id, text: 'Examples beat adjectives' });
      await postAs(t, cookie, `${A}/me/lessons/${id}/notes`).send({ text: 'second' }).expect(201);
      expect((await getAs(t, cookie, `${A}/me/lessons/${id}/notes`).expect(200)).body.items.map((n: { text: string }) => n.text)).toEqual(['Examples beat adjectives', 'second']);
      const edited = (await withAuth(t, 'put', cookie, `${A}/me/lessons/${id}/notes/${a.id}`).send({ text: 'edited' }).expect(200)).body;
      expect(edited.text).toBe('edited');
      await withAuth(t, 'delete', cookie, `${A}/me/lessons/${id}/notes/${a.id}`).expect(200);
      expect(await t.prisma.lessonNote.count()).toBe(1);
    });

    it('validates the text: empty, whitespace-only, 281 characters, unknown fields', async () => {
      const { cookie } = await learnerWithAccess(t, 'v@example.com');
      const id = await lessonId();
      const url = `${A}/me/lessons/${id}/notes`;
      await postAs(t, cookie, url).send({ text: '' }).expect(400);
      await postAs(t, cookie, url).send({ text: '   ' }).expect(400);
      await postAs(t, cookie, url).send({ text: 'x'.repeat(281) }).expect(400);
      await postAs(t, cookie, url).send({ text: 'ok', userId: randomUUID() }).expect(400); // mass assignment
      await postAs(t, cookie, url).send({ text: 'x'.repeat(280) }).expect(201); // boundary is allowed
    });

    it('is private: another learner, and a learner without access, get 404 and nothing leaks', async () => {
      const a = await learnerWithAccess(t, 'a@example.com');
      const b = await learnerWithAccess(t, 'b@example.com');
      const outsider = await learnerWithAccess(t, 'o@example.com', false);
      const id = await lessonId();
      const note = (await postAs(t, a.cookie, `${A}/me/lessons/${id}/notes`).send({ text: 'mine' }).expect(201)).body;
      expect((await getAs(t, b.cookie, `${A}/me/lessons/${id}/notes`).expect(200)).body.items).toEqual([]);
      await withAuth(t, 'put', b.cookie, `${A}/me/lessons/${id}/notes/${note.id}`).send({ text: 'hijack' }).expect(404);
      await withAuth(t, 'delete', b.cookie, `${A}/me/lessons/${id}/notes/${note.id}`).expect(404);
      await getAs(t, outsider.cookie, `${A}/me/lessons/${id}/notes`).expect(404);
      await postAs(t, outsider.cookie, `${A}/me/lessons/${id}/notes`).send({ text: 'x' }).expect(404);
      expect((await t.prisma.lessonNote.findUniqueOrThrow({ where: { id: note.id } })).text).toBe('mine');
      await getAs(t, a.cookie, `${A}/me/lessons/${randomUUID()}/notes`).expect(404); // unknown lesson looks the same
    });

    it('caps notes per lesson at 50', async () => {
      const { cookie, userId } = await learnerWithAccess(t, 'cap@example.com');
      const id = await lessonId();
      await t.prisma.lessonNote.createMany({ data: Array.from({ length: 50 }, (_, i) => ({ userId, lessonId: id, text: `n${i}` })) });
      await postAs(t, cookie, `${A}/me/lessons/${id}/notes`).send({ text: 'one too many' }).expect(409);
    });

    it('enforces the 1-280 character CHECK in the database itself', async () => {
      const { userId } = await learnerWithAccess(t, 'db@example.com');
      const id = await lessonId();
      await expect(t.prisma.lessonNote.create({ data: { userId, lessonId: id, text: '' } })).rejects.toThrow();
      await expect(t.prisma.lessonNote.create({ data: { userId, lessonId: id, text: 'x'.repeat(281) } })).rejects.toThrow();
      await expect(t.prisma.lessonNote.create({ data: { userId, lessonId: id, text: 'x'.repeat(280) } })).resolves.toBeTruthy();
    });
  });

  describe('clarity rating', () => {
    const completed = async (cookie: string) => {
      const s = (await postAs(t, cookie, `${A}/me/sessions`).send({}).expect(201)).body;
      await markStepsDone(t, s.id);
      await postAs(t, cookie, `${A}/me/sessions/${s.id}/complete`).expect(200);
      return s.id as string;
    };

    it('sets once, is idempotent for the same value, and refuses a different value', async () => {
      const { cookie } = await learnerWithAccess(t, 'c@example.com');
      const id = await completed(cookie);
      const url = `${A}/me/sessions/${id}/clarity`;
      expect((await postAs(t, cookie, url).send({ rating: 4 }).expect(200)).body.clarityRating).toBe(4);
      expect((await postAs(t, cookie, url).send({ rating: 4 }).expect(200)).body.clarityRating).toBe(4); // retry
      await postAs(t, cookie, url).send({ rating: 2 }).expect(409);
      expect((await getAs(t, cookie, `${A}/me/sessions/${id}`).expect(200)).body.clarityRating).toBe(4);
    });

    it('rejects out-of-range ratings and a session that is not completed', async () => {
      const { cookie } = await learnerWithAccess(t, 'r@example.com');
      const id = await completed(cookie);
      for (const rating of [0, 6, -1, 2.5, '3', null]) await postAs(t, cookie, `${A}/me/sessions/${id}/clarity`).send({ rating }).expect(400);
      const open = (await postAs(t, cookie, `${A}/me/sessions`).send({}).expect(201)).body.id as string;
      await postAs(t, cookie, `${A}/me/sessions/${open}/clarity`).send({ rating: 3 }).expect(409);
    });

    it('404s for another learner\'s session and leaves it unrated', async () => {
      const a = await learnerWithAccess(t, 'ca@example.com');
      const b = await learnerWithAccess(t, 'cb@example.com');
      const id = await completed(a.cookie);
      await postAs(t, b.cookie, `${A}/me/sessions/${id}/clarity`).send({ rating: 5 }).expect(404);
      expect((await t.prisma.studySession.findUniqueOrThrow({ where: { id } })).clarityRating).toBeNull();
    });

    it('enforces 1..5 in the database itself', async () => {
      const { userId } = await learnerWithAccess(t, 'cdb@example.com');
      for (const bad of [0, 6]) await expect(t.prisma.studySession.create({ data: { userId, status: 'completed', clarityRating: bad } })).rejects.toThrow();
      await expect(t.prisma.studySession.create({ data: { userId, status: 'completed', clarityRating: 5 } })).resolves.toBeTruthy();
    });
  });

  describe('pilot feedback', () => {
    it('stores the note with its page and answers 201 without echoing it back', async () => {
      const { cookie, userId } = await learnerWithAccess(t, 'f@example.com');
      const res = await postAs(t, cookie, `${A}/me/feedback`).send({ text: '  Module 2 is great  ', page: '/learn/map' }).expect(201);
      expect(res.body).toEqual({ received: true });
      expect(await t.prisma.pilotFeedback.findFirstOrThrow()).toMatchObject({ userId, text: 'Module 2 is great', page: '/learn/map' });
    });

    it('validates: empty, whitespace, 2001 characters, bad page, unknown fields', async () => {
      const { cookie } = await learnerWithAccess(t, 'fv@example.com');
      const url = `${A}/me/feedback`;
      await postAs(t, cookie, url).send({ text: '' }).expect(400);
      await postAs(t, cookie, url).send({ text: '   ' }).expect(400);
      await postAs(t, cookie, url).send({ text: 'x'.repeat(2001) }).expect(400);
      await postAs(t, cookie, url).send({ text: 'ok', page: 'https://evil.example' }).expect(400);
      await postAs(t, cookie, url).send({ text: 'ok', page: '/a b' }).expect(400);
      await postAs(t, cookie, url).send({ text: 'ok', userId: randomUUID() }).expect(400);
      await postAs(t, cookie, url).send({ text: 'x'.repeat(2000) }).expect(201);
      expect(await t.prisma.pilotFeedback.count()).toBe(1);
    });

    it('rate-limits per learner (5 per hour) with Retry-After, and limits are per user', async () => {
      const a = await learnerWithAccess(t, 'fa@example.com');
      const b = await learnerWithAccess(t, 'fb@example.com');
      for (let i = 0; i < 5; i++) await postAs(t, a.cookie, `${A}/me/feedback`).send({ text: `note ${i}` }).expect(201);
      const blocked = await postAs(t, a.cookie, `${A}/me/feedback`).send({ text: 'sixth' }).expect(429);
      expect(blocked.headers['retry-after']).toBe('3600');
      expect(blocked.body.error.code).toBe('rate_limited');
      await postAs(t, b.cookie, `${A}/me/feedback`).send({ text: 'still fine' }).expect(201);
      expect(await t.prisma.pilotFeedback.count()).toBe(6);
    });

    it('enforces the text and page CHECKs in the database itself', async () => {
      const userId = randomUUID();
      await expect(t.prisma.pilotFeedback.create({ data: { userId, text: '' } })).rejects.toThrow();
      await expect(t.prisma.pilotFeedback.create({ data: { userId, text: 'x'.repeat(2001) } })).rejects.toThrow();
      await expect(t.prisma.pilotFeedback.create({ data: { userId, text: 'ok', page: '/'.repeat(201) } })).rejects.toThrow();
      await expect(t.prisma.pilotFeedback.create({ data: { userId, text: 'ok' } })).resolves.toBeTruthy();
    });

    it('a learner can read only their OWN notes and their status, never anything staff wrote (ADR-0024)', async () => {
      const { cookie } = await learnerWithAccess(t, 'fr@example.com');
      const other = await learnerWithAccess(t, 'fr2@example.com');
      await postAs(t, cookie, `${A}/me/feedback`).send({ text: 'private' }).expect(201);
      await postAs(t, other.cookie, `${A}/me/feedback`).send({ text: 'someone else' }).expect(201);
      const list = (await getAs(t, cookie, `${A}/me/feedback`).expect(200)).body as { items: { text: string; status: string }[] };
      expect(list.items.map((i) => [i.text, i.status])).toEqual([['private', 'received']]);
    });
  });

  describe('dashboard overview', () => {
    it('requires a session', async () => { await get(t.app, `${A}/me/overview`).expect(401); });

    it('gives a brand-new learner zeros and empty lists, never sample data', async () => {
      const { cookie } = await learnerWithAccess(t, 'new@example.com');
      const o = (await getAs(t, cookie, `${A}/me/overview`).expect(200)).body;
      expect(o.focus).toMatchObject({ total: 0, daysStudied: 0, minutes: [0, 0, 0, 0, 0, 0, 0] });
      expect(o).toMatchObject({ firstTry: { right: 0, total: 0 }, lessonsDone: 0, journal: [], methods: [], lastFuzzyLine: null, lastMethod: null });
    });

    it('computes this learner\'s own figures only (focus minutes, journal, methods)', async () => {
      const a = await learnerWithAccess(t, 'oa@example.com');
      const b = await learnerWithAccess(t, 'ob@example.com');
      const method = await t.prisma.studyMethod.findUniqueOrThrow({ where: { slug: 'read-annotate' } });
      const now = new Date();
      const s = await t.prisma.studySession.create({ data: { userId: a.userId, status: 'completed', methodId: method.id, startedAt: new Date(now.getTime() - 40 * 60_000), endedAt: now } });
      await t.prisma.focusBlock.create({ data: { userId: a.userId, sessionId: s.id, kind: 'focus', startedAt: new Date(now.getTime() - 25 * 60_000), plannedEndAt: now, completedAt: now } });
      await t.prisma.journalEntry.create({ data: { userId: a.userId, sessionId: s.id, learned: 'examples beat adjectives', hard: 'still fuzzy on delimiters' } });
      const mine = (await getAs(t, a.cookie, `${A}/me/overview`).expect(200)).body;
      expect(mine.focus.total).toBe(25);
      expect(mine.focus.daysStudied).toBe(1);
      expect(mine.journal).toHaveLength(1);
      expect(mine.journal[0].text).toBe('examples beat adjectives');
      expect(mine.lastFuzzyLine).toBe('still fuzzy on delimiters');
      expect(mine.methods).toEqual([{ slug: 'read-annotate', name: 'Read and annotate', right: 0, total: 0, sessions: 1 }]);
      const theirs = (await getAs(t, b.cookie, `${A}/me/overview`).expect(200)).body;
      expect(theirs.focus.total).toBe(0);
      expect(theirs.journal).toEqual([]);
    });
  });
});

