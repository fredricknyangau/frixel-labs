import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';

/**
 * Query-plan evidence for the two new read paths (ADR-0012: verify performance claims with EXPLAIN (ANALYZE, BUFFERS)).
 * Seeds many learners, runs the plans, PRINTS them (read them in the CI log) and proves an index can serve each query:
 * with sequential scans disabled for the transaction, the plan must use the intended index. (On a tiny table the planner
 * rightly prefers a sequential scan, so the printed default plans are evidence of cost, not of index choice.)
 */
describe('query plans for the learner read paths', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  const explain = async (rows: Promise<{ 'QUERY PLAN': string }[]>) => (await rows).map((r) => r['QUERY PLAN']).join('\n');

  it('study windows read: one learner\'s windows by (user_id, weekday, start_minute)', async () => {
    const me = randomUUID();
    const data = Array.from({ length: 2000 }, (_, i) => ({ userId: i < 21 ? me : randomUUID(), weekday: i % 7, startMinute: (i % 20) * 60, endMinute: (i % 20) * 60 + 30 }));
    await t.prisma.studyWindow.createMany({ data });
    await t.prisma.$executeRaw`ANALYZE academy.study_windows`;
    const plans = await t.prisma.$transaction(async (tx) => {
      const normal = await explain(tx.$queryRaw`EXPLAIN (ANALYZE, BUFFERS) SELECT id, weekday, start_minute, end_minute FROM academy.study_windows WHERE user_id = ${me}::uuid ORDER BY weekday, start_minute`);
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;
      const forced = await explain(tx.$queryRaw`EXPLAIN (ANALYZE, BUFFERS) SELECT id, weekday, start_minute, end_minute FROM academy.study_windows WHERE user_id = ${me}::uuid ORDER BY weekday, start_minute`);
      return { normal, forced };
    });
    console.log(`PLAN study windows (default):\n${plans.normal}\n\nPLAN study windows (seqscan off):\n${plans.forced}`);
    expect(plans.forced).toMatch(/study_windows_user_id_weekday_start_minute_idx/);
  });

  it('feedback list: one learner\'s notes, newest first, keyset page of 21', async () => {
    const me = randomUUID();
    const base = Date.now() - 86_400_000;
    await t.prisma.pilotFeedback.createMany({ data: Array.from({ length: 3000 }, (_, i) => ({ userId: i < 60 ? me : randomUUID(), text: `n${i}`, createdAt: new Date(base + i * 1000) })) });
    await t.prisma.$executeRaw`ANALYZE academy.pilot_feedback`;
    const cursorT = new Date(base + 50_000).toISOString().replace('Z', '000Z');
    const cursorId = randomUUID();
    const run = (tx: Pick<typeof t.prisma, '$queryRaw'>) => explain(tx.$queryRaw`
      EXPLAIN (ANALYZE, BUFFERS)
      SELECT id::text, text, page, status, COALESCE(triaged_at, created_at)
      FROM academy.pilot_feedback
      WHERE user_id = ${me}::uuid AND (created_at, id) < (${cursorT}::timestamptz, ${cursorId}::uuid)
      ORDER BY created_at DESC, id DESC
      LIMIT 21`);
    const plans = await t.prisma.$transaction(async (tx) => {
      const normal = await run(tx);
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;
      return { normal, forced: await run(tx) };
    });
    console.log(`PLAN feedback list (default):\n${plans.normal}\n\nPLAN feedback list (seqscan off):\n${plans.forced}`);
    expect(plans.forced).toMatch(/pilot_feedback_user_id_created_at_idx/);
  });
});
