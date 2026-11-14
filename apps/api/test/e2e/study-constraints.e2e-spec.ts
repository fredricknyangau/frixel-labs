import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';

/**
 * Database-level guarantees for the Academy v2 study system (S1).
 * These hit the real constraints/indexes/triggers from the migration, not application code.
 */
describe('academy v2 constraints', () => {
  let t: TestApp;
  const user = () => randomUUID();
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  const method = async (slug = 'retrieval') => (await t.prisma.studyMethod.findUniqueOrThrow({ where: { slug } }));
  const session = (userId: string) => t.prisma.studySession.create({ data: { userId, status: 'active' } });
  const minutes = (n: number, from = new Date('2026-11-06T10:00:00Z')) => new Date(from.getTime() + n * 60_000);

  it('seeds the six study methods and the three v3 session methods, and survives test resets', async () => {
    const all = await t.prisma.studyMethod.findMany({ orderBy: { position: 'asc' } });
    expect(all.map((m) => m.slug)).toEqual(['retrieval', 'spaced', 'worked-examples', 'self-explanation', 'interleaving', 'teach-back', 'read-annotate', 'listen', 'practice-first']);
  });

  describe('method trials', () => {
    it('rejects a second `trying` trial for the same method, allows it after the first ends', async () => {
      const u = user(); const m = await method();
      const first = await t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id } });
      await expect(t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id } })).rejects.toThrow();
      await t.prisma.methodTrial.update({ where: { id: first.id }, data: { status: 'dropped', endedAt: new Date() } });
      await expect(t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id } })).resolves.toBeTruthy();
    });
    it('lets different users try the same method, and one user try different methods', async () => {
      const m1 = await method('retrieval'); const m2 = await method('spaced');
      const a = user();
      await t.prisma.methodTrial.create({ data: { userId: a, methodId: m1.id } });
      await t.prisma.methodTrial.create({ data: { userId: a, methodId: m2.id } });
      await t.prisma.methodTrial.create({ data: { userId: user(), methodId: m1.id } });
    });
    it('rejects a bad status, an ended `trying` trial and a duplicate rating per session', async () => {
      const u = user(); const m = await method();
      await expect(t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id, status: 'bogus' } })).rejects.toThrow();
      await expect(t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id, status: 'trying', endedAt: new Date() } })).rejects.toThrow();
      const trial = await t.prisma.methodTrial.create({ data: { userId: u, methodId: m.id } });
      const s = await session(u);
      await t.prisma.methodTrialFeedback.create({ data: { trialId: trial.id, sessionId: s.id, rating: 'helped' } });
      await expect(t.prisma.methodTrialFeedback.create({ data: { trialId: trial.id, sessionId: s.id, rating: 'not' } })).rejects.toThrow();
      const s2 = await session(u);
      await expect(t.prisma.methodTrialFeedback.create({ data: { trialId: trial.id, sessionId: s2.id, rating: 'great' } })).rejects.toThrow();
    });
  });

  describe('focus blocks', () => {
    const block = (userId: string, sessionId: string, over: Record<string, unknown> = {}) =>
      t.prisma.focusBlock.create({ data: { userId, sessionId, kind: 'focus', startedAt: minutes(0), plannedEndAt: minutes(25), ...over } });
    it('cannot be planned to end before (or at) its start', async () => {
      const u = user(); const s = await session(u);
      await expect(block(u, s.id, { plannedEndAt: minutes(-1) })).rejects.toThrow();
      await expect(block(u, s.id, { plannedEndAt: minutes(0) })).rejects.toThrow();
    });
    it('cannot be completed or cancelled before it started, or both', async () => {
      const u = user(); const s = await session(u);
      await expect(block(u, s.id, { completedAt: minutes(-5) })).rejects.toThrow();
      await expect(block(u, s.id, { cancelledAt: minutes(-5) })).rejects.toThrow();
      await expect(block(u, s.id, { completedAt: minutes(25), cancelledAt: minutes(26) })).rejects.toThrow();
    });
    it('allows only ONE open block per user (two devices), but many closed ones', async () => {
      const u = user(); const s = await session(u);
      const first = await block(u, s.id);
      await expect(block(u, s.id)).rejects.toThrow();
      await expect(block(u, (await session(u)).id, { kind: 'break' })).rejects.toThrow();
      await t.prisma.focusBlock.update({ where: { id: first.id }, data: { completedAt: minutes(25) } });
      await block(u, s.id, { startedAt: minutes(26), plannedEndAt: minutes(51) });
      // another user is independent
      await block(user(), (await session(user())).id);
    });
    it('rejects an unknown kind and negative paused time', async () => {
      const u = user(); const s = await session(u);
      await expect(block(u, s.id, { kind: 'nap' })).rejects.toThrow();
      await expect(block(u, s.id, { pausedTotalMs: -1 })).rejects.toThrow();
    });
  });

  describe('sessions, preferences, journal, twigs', () => {
    it('rejects a session that ends before it starts, a goal over 500 chars and a bad status', async () => {
      const u = user();
      await expect(t.prisma.studySession.create({ data: { userId: u, startedAt: minutes(10), endedAt: minutes(5) } })).rejects.toThrow();
      await expect(t.prisma.studySession.create({ data: { userId: u, goalText: 'x'.repeat(501) } })).rejects.toThrow();
      await expect(t.prisma.studySession.create({ data: { userId: u, status: 'paused' } })).rejects.toThrow();
      await expect(t.prisma.studySession.create({ data: { userId: u, goalText: 'x'.repeat(500) } })).resolves.toBeTruthy();
    });
    it('can exist with only a lesson or nothing else (every step optional)', async () => {
      await expect(t.prisma.studySession.create({ data: { userId: user() } })).resolves.toBeTruthy();
    });
    it('enforces preference domains and one row per user', async () => {
      const u = user();
      await t.prisma.learnerPreference.create({ data: { userId: u } });
      await expect(t.prisma.learnerPreference.create({ data: { userId: u } })).rejects.toThrow();
      for (const bad of [{ focusMinutes: 4 }, { focusMinutes: 121 }, { breakMinutes: 0 }, { breakMinutes: 31 }, { weeklySessionTarget: 0 }, { weeklySessionTarget: 29 }, { paperTheme: 'neon' }, { experienceLevel: 'guru' }]) {
        await expect(t.prisma.learnerPreference.create({ data: { userId: user(), ...bad } })).rejects.toThrow();
      }
    });
    it('limits journal fields to 2000 chars', async () => {
      const u = user();
      await expect(t.prisma.journalEntry.create({ data: { userId: u, learned: 'x'.repeat(2001) } })).rejects.toThrow();
      await expect(t.prisma.journalEntry.create({ data: { userId: u, hard: 'x'.repeat(2001) } })).rejects.toThrow();
      await expect(t.prisma.journalEntry.create({ data: { userId: u, next: 'x'.repeat(2000) } })).resolves.toBeTruthy();
    });
    it('keeps setup steps unique per user', async () => {
      const u = user();
      await t.prisma.setupProgress.create({ data: { userId: u, stepKey: 'git' } });
      await expect(t.prisma.setupProgress.create({ data: { userId: u, stepKey: 'git' } })).rejects.toThrow();
    });
  });

  describe('access requests', () => {
    const base = { name: 'Amina', email: 'Amina@Example.com', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn.', consentAt: new Date(), windowBucket: 100, ipHash: 'h' };
    it('treats email case-insensitively and is unique per email + course + 30-day bucket', async () => {
      await t.prisma.accessRequest.create({ data: base });
      await expect(t.prisma.accessRequest.create({ data: { ...base, email: 'amina@example.com' } })).rejects.toThrow();
      await t.prisma.accessRequest.create({ data: { ...base, courseKey: 'pg', courseSlug: 'pg' } }); // different course
      await t.prisma.accessRequest.create({ data: { ...base, windowBucket: 101 } }); // next window
    });
    it('rejects bad enums and motivation over 500 chars', async () => {
      for (const bad of [{ device: 'tablet' }, { hoursPerWeek: '40' }, { experienceLevel: 'x' }, { motivation: 'x'.repeat(501) }]) {
        await expect(t.prisma.accessRequest.create({ data: { ...base, email: `${randomUUID()}@e.com`, ...bad } })).rejects.toThrow();
      }
    });
  });

  describe('portfolios', () => {
    it('is private by default and cannot be public without consent or after revocation', async () => {
      const p = await t.prisma.portfolio.create({ data: { userId: user(), slug: 'ada-lovelace' } });
      expect(p.isPublic).toBe(false);
      await expect(t.prisma.portfolio.update({ where: { id: p.id }, data: { isPublic: true } })).rejects.toThrow();
      await t.prisma.portfolio.update({ where: { id: p.id }, data: { isPublic: true, consentedAt: new Date() } });
      await expect(t.prisma.portfolio.update({ where: { id: p.id }, data: { revokedAt: new Date() } })).rejects.toThrow(); // still public
      await t.prisma.portfolio.update({ where: { id: p.id }, data: { isPublic: false, revokedAt: new Date() } });
    });
    it('validates slug format, headline length and slug uniqueness', async () => {
      for (const slug of ['A', 'Upper-Case', '-lead', 'trail-', 'has space', 'x'.repeat(41), 'a_b']) {
        await expect(t.prisma.portfolio.create({ data: { userId: user(), slug } })).rejects.toThrow();
      }
      await expect(t.prisma.portfolio.create({ data: { userId: user(), slug: 'ok-slug', headline: 'x'.repeat(121) } })).rejects.toThrow();
      await t.prisma.portfolio.create({ data: { userId: user(), slug: 'ok-slug' } });
      await expect(t.prisma.portfolio.create({ data: { userId: user(), slug: 'ok-slug' } })).rejects.toThrow();
    });
  });

  describe('review items and twigs', () => {
    it('requires exactly one subject, a box of 1..5 and one item per subject', async () => {
      const u = user();
      await expect(t.prisma.reviewItem.create({ data: { userId: u, dueAt: new Date() } })).rejects.toThrow(); // no subject
      await expect(t.prisma.reviewItem.create({ data: { userId: u, lessonId: randomUUID(), questionId: randomUUID(), dueAt: new Date() } })).rejects.toThrow();
      const lessonId = randomUUID();
      await t.prisma.$executeRaw`INSERT INTO academy.review_items (id, user_id, lesson_id, box, due_at, updated_at) VALUES (${randomUUID()}::uuid, ${u}::uuid, ${lessonId}::uuid, 1, now(), now())`;
      await expect(t.prisma.$executeRaw`INSERT INTO academy.review_items (id, user_id, lesson_id, box, due_at, updated_at) VALUES (${randomUUID()}::uuid, ${u}::uuid, ${lessonId}::uuid, 2, now(), now())`).rejects.toThrow();
      await expect(t.prisma.$executeRaw`INSERT INTO academy.review_items (id, user_id, lesson_id, box, due_at, updated_at) VALUES (${randomUUID()}::uuid, ${u}::uuid, ${randomUUID()}::uuid, 6, now(), now())`).rejects.toThrow();
    });
  });
});
