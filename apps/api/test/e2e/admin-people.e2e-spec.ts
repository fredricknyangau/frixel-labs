import request from 'supertest';
import { Prisma } from '../../src/generated/prisma/client.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post, STRONG_PASSWORD } from '../support/http.js';
import { completeLesson, getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin';
const ACADEMY = '/api/v1/academy';
const CAP = '/api/v1/learn/capstone/demo-path-capstone';
let t: TestApp;
let admin: Staff;
let instructor: Staff;

const put = (cookie: string, path: string) => request(t.app.getHttpServer()).put(path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);
const as = (s: Staff, path: string) => get(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const asPost = (s: Staff, path: string) => post(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const UNKNOWN = '0197a0aa-0000-7000-8000-000000000001';

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});
beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDatabase(t.prisma);
  await publishFixture(t);
  await t.app.get(CapstoneService, { strict: false }).seedPilotDefinition('demo-path');
  admin = await createStaff(t, 'ppl-admin@example.com', 'admin');
  instructor = await createStaff(t, 'ppl-inst@example.com', 'instructor');
});

const SECRETS = {
  journal: 'JOURNAL-SECRET-TEXT',
  note: 'LESSON-NOTE-SECRET',
  twig: 'TWIG-SECRET',
  goal: 'SESSION-GOAL-SECRET',
  reflection: 'REFLECTION-SECRET',
  decision: 'DECISION-SECRET-TITLE',
  disclosure: 'AI-DISCLOSURE-SECRET',
  feedback: 'FEEDBACK-TEXT-SECRET',
  profile: 'PROFILE-BIO-SECRET', // ADR-0024: the learner profile is private too
};

/** A learner with rows in EVERY learner-keyed table: the private categories and the records that stay. */
async function seedFullLearner(email: string, name: string, slug: string) {
  const l = await learnerWithAccess(t, email, true, { displayName: name });
  const id = l.userId;
  await completeLesson(t, l.cookie, 'lesson-a'); // lesson_progress, progress_events, assessment_attempts
  await postAs(t, l.cookie, `${CAP}/project`).send({ title: `${name} ledger`, summary: 'A small ledger app with a relational model.' }).expect(200);
  await postAs(t, l.cookie, `${CAP}/milestones/1/submissions`).send({ links: ['https://github.com/example/repo'], notes: 'Shared with reviewers.' }).expect(201);
  const record = (await postAs(t, l.cookie, `${CAP}/decision-records`).send({ title: SECRETS.decision, context: 'ctx here', options: 'a; b', decision: 'a', consequences: 'none' }).expect(201)).body as { id: string };
  await put(l.cookie, `${CAP}/ai-disclosure`).send({ toolsUsed: SECRETS.disclosure, usedFor: 'explaining', verified: 'ran the tests' }).expect(200);
  await postAs(t, l.cookie, `${ACADEMY}/me/feedback`).send({ text: SECRETS.feedback, page: '/learn' }).expect(201);
  const project = await t.prisma.learnerProject.findFirstOrThrow({ where: { userId: id } });
  await put(l.cookie, `${ACADEMY}/me/portfolio`).send({ slug, headline: `${name} builds`, items: [{ kind: 'capstone_project', refId: project.id }, { kind: 'decision_record', refId: record.id }] }).expect(200);
  await postAs(t, l.cookie, `${ACADEMY}/me/portfolio/consent`).send({ confirm: true }).expect(200);

  const attempt = await t.prisma.assessmentAttempt.findFirstOrThrow({ where: { userId: id } });
  await t.prisma.attemptReveal.create({ data: { attemptId: attempt.id, userId: id } });

  // Private study data, written straight to the tables.
  const lesson = await t.prisma.lesson.findFirstOrThrow({ where: { slug: 'lesson-a' } });
  const question = await t.prisma.question.findFirstOrThrow();
  const method = await t.prisma.studyMethod.findFirstOrThrow();
  await t.prisma.learnerPreference.create({ data: { userId: id, plainReading: true } });
  await t.prisma.learnerProfile.create({ data: { userId: id, bio: SECRETS.profile, location: 'Nakuru, Kenya', githubUrl: 'https://github.com/example' } });
  await t.prisma.studyWindow.create({ data: { userId: id, weekday: 2, startMinute: 1140, endMinute: 1260 } });
  const trial = await t.prisma.methodTrial.create({ data: { userId: id, methodId: method.id } });
  const session = await t.prisma.studySession.create({ data: { userId: id, lessonId: lesson.id, goalText: SECRETS.goal, methodId: method.id } });
  await t.prisma.focusBlock.create({ data: { sessionId: session.id, userId: id, kind: 'focus', startedAt: new Date(), plannedEndAt: new Date(Date.now() + 1_500_000) } });
  await t.prisma.journalEntry.create({ data: { userId: id, sessionId: session.id, learned: SECRETS.journal } });
  await t.prisma.journalEntry.create({ data: { userId: id, learned: 'DELETED-ENTRY-TEXT', deletedAt: new Date() } });
  await t.prisma.reviewItem.create({ data: { userId: id, questionId: question.id, dueAt: new Date() } });
  await t.prisma.mapTwig.create({ data: { userId: id, lessonId: lesson.id, text: SECRETS.twig } });
  await t.prisma.lessonNote.create({ data: { userId: id, lessonId: lesson.id, text: SECRETS.note } });
  await t.prisma.setupProgress.create({ data: { userId: id, stepKey: 'node' } });
  await t.prisma.reflectionResponse.create({ data: { userId: id, questionId: question.id, response: SECRETS.reflection } });
  await t.prisma.methodTrialFeedback.create({ data: { trialId: trial.id, sessionId: session.id, rating: 'helped' } });

  const request_ = await t.prisma.accessRequest.create({
    data: { name: name, email, courseKey: 'demo-course', courseSlug: 'demo-course', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'I want to learn backend work.', consentAt: new Date(), windowBucket: 1, ipHash: 'a'.repeat(64) },
  });
  await t.prisma.accessRequestDecision.create({ data: { requestId: request_.id, decision: 'approved', decidedBy: admin.userId, reason: 'Fits the cohort' } });
  return { ...l, email, name, slug, projectId: project.id, requestId: request_.id };
}

/**
 * Every academy table that has a `user_id` column. The list is HARD-CODED on purpose and checked against
 * information_schema: when someone adds a table keyed by user, this test fails until the erasure (and this list) is
 * updated, so a new private table can never be forgotten. Identifiers come from this constant, never from a request.
 */
const USER_TABLES = [
  'assessment_attempts', 'attempt_reveals', 'enrolments', 'focus_blocks', 'journal_entries', 'learner_preferences', 'learner_profiles', 'learner_projects',
  'lesson_notes', 'lesson_progress', 'map_twigs', 'method_trials', 'pilot_feedback', 'portfolios', 'progress_events',
  'reflection_responses', 'review_items', 'setup_progress', 'study_sessions', 'study_windows',
] as const;

/** The number of rows the user has in each of those tables. */
async function rowsPerTable(userId: string): Promise<Record<string, number>> {
  const found = await t.prisma.$queryRaw<{ table_name: string }[]>`SELECT table_name FROM information_schema.columns WHERE table_schema = 'academy' AND column_name = 'user_id' ORDER BY 1`;
  expect(found.map((r) => r.table_name), 'a table with a user_id column was added: extend the erasure and USER_TABLES').toEqual([...USER_TABLES]);
  const out: Record<string, number> = {};
  for (const name of USER_TABLES) {
    const [row] = await t.prisma.$queryRaw<{ n: number }[]>(Prisma.sql`SELECT count(*)::int AS n FROM ${Prisma.raw(`academy.${name}`)} WHERE user_id = ${userId}::uuid`);
    out[name] = row!.n;
  }
  return out;
}

/** Tables whose rows deliberately survive an erasure so aggregates stay true (all immutable or counted). */
const KEPT = ['assessment_attempts', 'attempt_reveals', 'enrolments', 'learner_projects', 'lesson_progress', 'progress_events'];

describe('authorisation', () => {
  it.each([
    ['GET', '/people'],
    ['GET', `/people/${UNKNOWN}`],
    ['POST', `/people/${UNKNOWN}/export`],
    ['POST', `/people/${UNKNOWN}/erase`],
    ['GET', '/access-requests/export'],
  ] as const)('%s %s: 401, 403 learner, 403 instructor', async (method, path) => {
    const call = (cookie?: string) => {
      const r = method === 'GET' ? get(t.app, `${ADMIN}${path}`) : post(t.app, `${ADMIN}${path}`).send({ reason: 'x', confirm_email: 'a@b.co' });
      return cookie ? r.set('Cookie', cookie) : r;
    };
    await call().expect(401);
    await createLearner(t, `ppl-l-${method}-${path.length}@example.com`);
    const learnerCookie = await loginCookie(t, `ppl-l-${method}-${path.length}@example.com`);
    await call(learnerCookie).expect(403);
    await call(instructor.cookie).expect(403);
  });

  it('the learner export is 401 without a session and works for any signed-in learner', async () => {
    await get(t.app, `${ACADEMY}/me/export`).expect(401);
    const l = await learnerWithAccess(t, 'ppl-self@example.com');
    await getAs(t, l.cookie, `${ACADEMY}/me/export`).expect(200);
  });
});

describe('GET /admin/people', () => {
  it('lists every account with masked emails, filters, areas and keyset pages', async () => {
    const ada = await learnerWithAccess(t, 'zz-ada@example.com', true, { displayName: 'Zed Ada' });
    const bob = await createLearner(t, 'zz-bob@example.com', { displayName: 'Zed Bob' });
    await t.prisma.user.update({ where: { id: bob.userId }, data: { status: 'disabled' } });

    const all = await as(admin, '/people?limit=100').expect(200);
    expect(all.body.items.length).toBe(4); // two staff, two learners
    expect(JSON.stringify(all.body)).not.toMatch(/zz-ada@example\.com|ppl-admin@example\.com/);
    const adaRow = all.body.items.find((p: { id: string }) => p.id === ada.userId);
    expect(adaRow).toMatchObject({ display_name: 'Zed Ada', roles: ['learner'], status: 'active', areas: ['academy'] });
    expect(adaRow.email_masked).toContain('•');
    expect(all.body.items.find((p: { id: string }) => p.id === bob.userId).areas).toEqual([]);

    expect((await as(admin, '/people?role=instructor').expect(200)).body.items.map((p: { id: string }) => p.id)).toEqual([instructor.userId]);
    expect((await as(admin, '/people?status=disabled').expect(200)).body.items.map((p: { id: string }) => p.id)).toEqual([bob.userId]);
    expect((await as(admin, '/people?search=zed').expect(200)).body.items).toHaveLength(2);
    expect((await as(admin, '/people?search=zz-ada').expect(200)).body.items.map((p: { id: string }) => p.id)).toEqual([ada.userId]);

    const p1 = await as(admin, '/people?limit=3').expect(200);
    expect(p1.body.items).toHaveLength(3);
    const p2 = await as(admin, `/people?limit=3&cursor=${p1.body.next_cursor as string}`).expect(200);
    expect(p2.body.items).toHaveLength(1);
    expect(p2.body.next_cursor).toBeNull();
    await as(admin, '/people?role=bogus').expect(400);
    await as(admin, '/people?cursor=garbage').expect(400);
  });

  it('detail shows the Academy footprint, null without one, and 404 for an unknown id', async () => {
    const ada = await seedFullLearner('det-ada@example.com', 'Ada', 'det-ada');
    const d = await as(admin, `/people/${ada.userId}`).expect(200);
    expect(d.body).toMatchObject({ id: ada.userId, display_name: 'Ada', roles: ['learner'], status: 'active', academy: { enrolments: 1, access_requests: 1, invites: 1, has_portfolio: true } });
    expect(d.body.email_masked).toContain('•');
    expect(JSON.stringify(d.body)).not.toContain('det-ada@example.com');
    expect((await as(admin, `/people/${instructor.userId}`).expect(200)).body.academy).toBeNull();
    await as(admin, `/people/${UNKNOWN}`).expect(404);
    await as(admin, '/people/not-a-uuid').expect(400);
  });
});

describe('POST /admin/people/:id/export', () => {
  it('returns the learner record as an attachment, with answers and feedback, and none of the private categories', async () => {
    const ada = await seedFullLearner('exp-ada@example.com', 'Ada', 'exp-ada');
    const res = await asPost(admin, `/people/${ada.userId}/export`).send().expect(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.headers['content-disposition']).toMatch(new RegExp(`^attachment; filename="frixel-export-${ada.userId}-\\d{4}-\\d{2}-\\d{2}\\.json"$`));
    expect(res.headers['cache-control']).toContain('no-store');
    const doc = res.body as Record<string, unknown[] & Record<string, unknown>>;
    expect(doc.profile).toMatchObject({ id: ada.userId, email: 'exp-ada@example.com', display_name: 'Ada' });
    for (const section of ['roles', 'invites', 'enrolments', 'lesson_progress', 'assessment_attempts', 'capstone_projects', 'access_requests', 'pilot_feedback']) expect((doc[section] as unknown[]).length, section).toBeGreaterThan(0);
    expect(doc.portfolio).toMatchObject({ slug: 'exp-ada', is_public: true });
    expect((doc.assessment_attempts as { answers: unknown }[])[0]!.answers).toBeTruthy(); // the learner's own answers
    expect(JSON.stringify(doc.pilot_feedback)).toContain(SECRETS.feedback);
    const text = JSON.stringify(doc);
    for (const secret of Object.values(SECRETS).filter((s) => s !== SECRETS.feedback)) expect(text, secret).not.toContain(secret);
    expect(text).not.toContain('DELETED-ENTRY-TEXT');
    expect(text).not.toMatch(/token|password|ip_hash|secret_ciphertext|"private"/i);
    expect(Object.keys(doc)).not.toContain('private');
    // the issuer of an enrolment is a category, never another person's id
    expect(JSON.stringify(doc.enrolments)).not.toContain(admin.userId);
  });

  it('writes an audit row with counts only, before returning', async () => {
    const ada = await seedFullLearner('aud-ada@example.com', 'Ada', 'aud-ada');
    await asPost(admin, `/people/${ada.userId}/export`).send().expect(200);
    const [event] = await t.prisma.auditEvent.findMany({ where: { action: 'platform.dsar.exported', targetId: ada.userId } });
    expect(event).toMatchObject({ actorUserId: admin.userId, targetType: 'user' });
    expect((event!.after as { sections: Record<string, number> }).sections).toMatchObject({ enrolments: 1, pilot_feedback: 1, capstone_projects: 1 });
    expect(JSON.stringify(event)).not.toMatch(/aud-ada@example|FEEDBACK-TEXT|Ada/);
  });

  it('404 for an unknown person; 10 per 10 minutes per staff member', async () => {
    await asPost(admin, `/people/${UNKNOWN}/export`).send().expect(404);
    const l = await createLearner(t, 'thr-l@example.com');
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await asPost(admin, `/people/${l.userId}/export`).send()).status;
    expect(last).toBe(429);
  });
});

describe('POST /admin/people/:id/erase', () => {
  const erase = (s: Staff, id: string, body: Record<string, unknown>) => asPost(s, `/people/${id}/erase`).send(body);

  it('deletes every private row, anonymises the person, revokes sessions and keeps the records that feed aggregates', async () => {
    const ada = await seedFullLearner('era-ada@example.com', 'Ada', 'era-ada');
    const bea = await seedFullLearner('era-bea@example.com', 'Bea', 'era-bea'); // must be untouched
    const before = await rowsPerTable(ada.userId);
    const privateTables = Object.keys(before).filter((n) => !KEPT.includes(n));
    for (const table of privateTables) expect(before[table], `seed must put a row in ${table}`).toBeGreaterThan(0);
    for (const table of KEPT) expect(before[table], `seed must put a row in ${table}`).toBeGreaterThan(0);
    expect(await t.prisma.decisionRecord.count({ where: { project: { userId: ada.userId } } })).toBe(1);
    expect(await t.prisma.aiUseDisclosure.count({ where: { project: { userId: ada.userId } } })).toBe(1);
    expect(await t.prisma.methodTrialFeedback.count()).toBeGreaterThan(0);
    const beaBefore = await rowsPerTable(bea.userId);

    await erase(admin, ada.userId, { reason: 'Data deletion request received by email', confirm_email: '  ERA-ADA@example.com ' }).expect(204);

    const after = await rowsPerTable(ada.userId);
    for (const table of privateTables) expect(after[table], `${table} must be empty`).toBe(0);
    for (const table of KEPT) expect(after[table], `${table} must be kept`).toBe(before[table]);
    expect(await t.prisma.decisionRecord.count({ where: { project: { userId: ada.userId } } })).toBe(0);
    expect(await t.prisma.aiUseDisclosure.count({ where: { project: { userId: ada.userId } } })).toBe(0);
    expect(await t.prisma.portfolioItem.count({ where: { portfolio: { userId: ada.userId } } })).toBe(0);
    expect(await t.prisma.milestoneSubmission.count({ where: { milestone: { project: { userId: ada.userId } } } })).toBe(1); // submissions stay
    expect(await rowsPerTable(bea.userId)).toEqual(beaBefore);
    expect(await t.prisma.decisionRecord.count({ where: { project: { userId: bea.userId } } })).toBe(1);

    const user = await t.prisma.user.findUniqueOrThrow({ where: { id: ada.userId } });
    expect(user).toMatchObject({ email: `erased+${ada.userId}@invalid`, displayName: 'Erased learner', status: 'disabled' });
    expect(await t.prisma.passwordCredential.count({ where: { userId: ada.userId } })).toBe(0);
    expect(await t.prisma.mfaFactor.count({ where: { userId: ada.userId } })).toBe(0);
    expect(await t.prisma.session.count({ where: { userId: ada.userId, revokedAt: null } })).toBe(0);
    await getAs(t, ada.cookie, `${ACADEMY}/me/export`).expect(401); // the old session no longer works
    await post(t.app, '/api/v1/auth/login').send({ email: 'era-ada@example.com', password: STRONG_PASSWORD }).expect(401);

    const request_ = await t.prisma.accessRequest.findUniqueOrThrow({ where: { id: ada.requestId } });
    expect(request_).toMatchObject({ name: 'Erased', motivation: '', ipHash: 'erased', email: `erased+${ada.requestId}@invalid` });
    expect(await t.prisma.accessRequestDecision.count({ where: { requestId: ada.requestId } })).toBe(1); // append-only record stays
    expect(await t.prisma.invite.count({ where: { email: 'era-ada@example.com' } })).toBe(0);
    await get(t.app, `${ACADEMY}/portfolios/era-ada`).expect(404);
    await get(t.app, `${ACADEMY}/portfolios/era-bea`).expect(200);

    // Aggregates still count the erased learner's progress.
    const insights = await as(admin, '/academy/insights/lessons?course=demo-course').expect(200);
    expect(insights.body.lessons.find((l: { lesson_slug: string }) => l.lesson_slug === 'lesson-a')).toMatchObject({ learners_started: 2, learners_completed: 2 });

    // The audit row: counts and the reason, no personal data.
    const [event] = await t.prisma.auditEvent.findMany({ where: { action: 'platform.dsar.erased', targetId: ada.userId } });
    expect(event).toMatchObject({ actorUserId: admin.userId, reason: 'Data deletion request received by email' });
    // 13 private rows: decision record, AI disclosure, 2 journal entries, focus block, session, trial, review item, twig, note, setup step, reflection, preferences
    expect(event!.after).toMatchObject({ status: 'disabled', private_rows_deleted: 15, pilot_feedback: 1, portfolios: 1, portfolio_items: 2, access_requests_anonymised: 1 });
    expect(JSON.stringify(event)).not.toMatch(/era-ada@example|Ada|JOURNAL-SECRET|FEEDBACK-TEXT/);
    expect(JSON.stringify(event)).not.toMatch(/journal|lesson_notes|study_sessions|decision_records|preferences|reflection/i); // staff read the audit log: no private category is named

    // Already erased: 409. Detail still works and shows the placeholder, masked.
    await erase(admin, ada.userId, { reason: 'again', confirm_email: 'era-ada@example.com' }).expect(409);
  });

  it('refuses staff targets and yourself (409), a wrong address (400, never echoed), a missing reason (400) and unknown ids (404)', async () => {
    const ada = await seedFullLearner('ref-ada@example.com', 'Ada', 'ref-ada');
    await erase(admin, instructor.userId, { reason: 'x', confirm_email: 'ppl-inst@example.com' }).expect(409);
    await erase(admin, admin.userId, { reason: 'x', confirm_email: 'ppl-admin@example.com' }).expect(409);
    const wrong = await erase(admin, ada.userId, { reason: 'x', confirm_email: 'someone-else@example.com' }).expect(400);
    expect(JSON.stringify(wrong.body)).not.toContain('ref-ada@example.com');
    await erase(admin, UNKNOWN, { reason: 'x', confirm_email: 'a@b.co' }).expect(404);
    // erase is throttled to 5 per 10 minutes per staff member, so the body-validation cases use a second admin
    const admin2 = await createStaff(t, 'ppl-admin2@example.com', 'admin');
    await erase(admin2, ada.userId, { confirm_email: 'ref-ada@example.com' }).expect(400);
    await erase(admin2, ada.userId, { reason: '', confirm_email: 'ref-ada@example.com' }).expect(400);
    await erase(admin2, ada.userId, { reason: 'x'.repeat(501), confirm_email: 'ref-ada@example.com' }).expect(400);
    await erase(admin2, ada.userId, { reason: 'x' }).expect(400);
    expect(await t.prisma.journalEntry.count({ where: { userId: ada.userId } })).toBeGreaterThan(0); // nothing was deleted
    expect((await t.prisma.user.findUniqueOrThrow({ where: { id: ada.userId } })).status).toBe('active');
  });

  it('needs a fresh authenticator code (step-up)', async () => {
    const ada = await seedFullLearner('stp-ada@example.com', 'Ada', 'stp-ada');
    await t.prisma.$executeRaw`UPDATE identity.session_mfa SET step_up_at = now() - interval '11 minutes' WHERE session_id IN (SELECT id FROM identity.sessions WHERE user_id = ${admin.userId}::uuid)`;
    const res = await erase(admin, ada.userId, { reason: 'x', confirm_email: 'stp-ada@example.com' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('step_up_required');
    expect(await t.prisma.journalEntry.count({ where: { userId: ada.userId } })).toBeGreaterThan(0);
  });

  it('rolls EVERYTHING back (private rows, decision records, identity) when the audit row cannot be written', async () => {
    const ada = await seedFullLearner('rbk-ada@example.com', 'Ada', 'rbk-ada');
    const before = await rowsPerTable(ada.userId);
    vi.spyOn(t.app.get(AuditService, { strict: false }), 'record').mockRejectedValueOnce(new Error('audit down'));
    await erase(admin, ada.userId, { reason: 'x', confirm_email: 'rbk-ada@example.com' }).expect(500);
    expect(await rowsPerTable(ada.userId)).toEqual(before);
    expect(await t.prisma.decisionRecord.count({ where: { project: { userId: ada.userId } } })).toBe(1);
    expect(await t.prisma.user.findUniqueOrThrow({ where: { id: ada.userId } })).toMatchObject({ email: 'rbk-ada@example.com', status: 'active' });
    expect(await t.prisma.passwordCredential.count({ where: { userId: ada.userId } })).toBe(1);
    expect(await t.prisma.session.count({ where: { userId: ada.userId, revokedAt: null } })).toBeGreaterThan(0);
  });
});

describe('decision records stay immutable outside an erasure', () => {
  it('a plain DELETE and a plain UPDATE are refused, before and after an erasure ran in another transaction', async () => {
    const ada = await seedFullLearner('imm-ada@example.com', 'Ada', 'imm-ada');
    const bea = await seedFullLearner('imm-bea@example.com', 'Bea', 'imm-bea');
    const adaRecord = await t.prisma.decisionRecord.findFirstOrThrow({ where: { project: { userId: ada.userId } } });
    const beaRecord = await t.prisma.decisionRecord.findFirstOrThrow({ where: { project: { userId: bea.userId } } });
    await expect(t.prisma.$executeRaw`DELETE FROM academy.decision_records WHERE id = ${adaRecord.id}::uuid`).rejects.toThrow(/immutable/);
    await expect(t.prisma.$executeRaw`UPDATE academy.decision_records SET title = 'x' WHERE id = ${adaRecord.id}::uuid`).rejects.toThrow(/immutable/);

    // Even INSIDE a transaction that set the erasure flag, an UPDATE is refused.
    await expect(
      t.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('frixel.erasure', 'on', true)`;
        await tx.$executeRaw`UPDATE academy.decision_records SET title = 'x' WHERE id = ${adaRecord.id}::uuid`;
      }),
    ).rejects.toThrow(/immutable/);

    await asPost(admin, `/people/${ada.userId}/erase`).send({ reason: 'Erasure request', confirm_email: 'imm-ada@example.com' }).expect(204);
    expect(await t.prisma.decisionRecord.count({ where: { id: adaRecord.id } })).toBe(0);
    // The flag died with the erasure transaction: Bea's record is still protected from a plain DELETE.
    await expect(t.prisma.$executeRaw`DELETE FROM academy.decision_records WHERE id = ${beaRecord.id}::uuid`).rejects.toThrow(/immutable/);
    // And the shared guard of the other immutable tables is untouched.
    await expect(t.prisma.$executeRaw`DELETE FROM academy.milestone_submissions`).rejects.toThrow(/immutable/);
  });
});

describe('GET /academy/me/export (the owner)', () => {
  it('includes the private categories, only the caller\'s own data, and audits counts', async () => {
    const ada = await seedFullLearner('own-ada@example.com', 'Ada', 'own-ada');
    const bea = await seedFullLearner('own-bea@example.com', 'Bea', 'own-bea');
    const res = await getAs(t, ada.cookie, `${ACADEMY}/me/export`).expect(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="frixel-my-data-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers['cache-control']).toContain('no-store');
    const doc = res.body as { private: Record<string, unknown[]>; profile: { id: string } };
    expect(doc.profile.id).toBe(ada.userId);
    for (const key of ['preferences', 'method_trials', 'study_sessions', 'focus_blocks', 'journal_entries', 'review_items', 'map_twigs', 'lesson_notes', 'setup_progress', 'reflection_responses', 'decision_records', 'ai_use_disclosures', 'learner_profile', 'study_windows']) {
      expect(doc.private[key]!.length, key).toBeGreaterThan(0);
    }
    expect(doc.private.journal_entries).toHaveLength(1); // the entry the learner deleted is not exported
    const text = JSON.stringify(res.body);
    for (const secret of Object.values(SECRETS)) expect(text, secret).toContain(secret);
    expect(text).not.toContain('DELETED-ENTRY-TEXT');
    expect(text).not.toMatch(/own-bea|\bBea\b|token_hash|password/i); // whole word: a bare /bea/i also matches hex inside an id
    expect(JSON.stringify(res.body)).not.toContain(bea.userId);
    const [event] = await t.prisma.auditEvent.findMany({ where: { action: 'academy.learner.self_exported', targetId: ada.userId } });
    expect(event).toMatchObject({ actorUserId: ada.userId, actorRole: 'learner' });
    // 14 private rows exported (12 + the profile and one study window): the deleted journal entry is not included
    expect((event!.after as { sections: Record<string, number> }).sections).toMatchObject({ enrolments: 1, pilot_feedback: 1, private_rows: 14 });
    expect(JSON.stringify(event)).not.toMatch(/SECRET|journal|lesson_notes|study_sessions|decision_records|preferences|reflection/i); // the audit log names no private category
  });

  it('is throttled to 5 per 10 minutes per user', async () => {
    const l = await learnerWithAccess(t, 'own-thr@example.com');
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await getAs(t, l.cookie, `${ACADEMY}/me/export`)).status;
    expect(last).toBe(429);
  });
});

describe('GET /admin/access-requests/export', () => {
  async function seedRequests() {
    for (const [name, email, decision] of [['Cy First', 'csv-cy@example.com', null], ['=SUM(1+1)', 'csv-eq@example.com', 'approved'], ['Di Third', 'csv-di@example.com', 'rejected']] as const) {
      const r = await t.prisma.accessRequest.create({ data: { name, email, courseKey: '', experienceLevel: 'new_to_tech', hoursPerWeek: '4-7', device: 'phone', motivation: 'Wants to learn, with "quotes", and commas.', consentAt: new Date(), windowBucket: 1, ipHash: 'b'.repeat(64) } });
      if (decision) await t.prisma.accessRequestDecision.create({ data: { requestId: r.id, decision, decidedBy: admin.userId, reason: 'r' } });
    }
  }

  it('masks emails by default, honours the filters, neutralises spreadsheet formulas and never exports the IP hash', async () => {
    await seedRequests();
    const res = await as(admin, '/access-requests/export').expect(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv; charset=utf-8/);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="access-requests-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers['cache-control']).toContain('no-store');
    const lines = res.text.trimEnd().split('\n');
    expect(lines[0]).toBe('created_at,name,email,course,experience_level,hours_per_week,device,motivation,status,decided_at');
    expect(lines).toHaveLength(4);
    expect(res.text).not.toMatch(/csv-cy@example|csv-eq@example|csv-di@example|b{64}/);
    expect(res.text).toContain('c•••••@example.com');
    expect(res.text).toContain("'=SUM(1+1)"); // formula guard
    expect(res.text).toContain('"Wants to learn, with ""quotes"", and commas."');

    const pending = await as(admin, '/access-requests/export?status=pending').expect(200);
    expect(pending.text.trimEnd().split('\n')).toHaveLength(2);
    expect(pending.text).toContain('pending');
    const approved = await as(admin, '/access-requests/export?status=approved').expect(200);
    expect(approved.text).toContain('approved');
    expect(approved.text.trimEnd().split('\n')).toHaveLength(2);
    expect((await as(admin, '/access-requests/export?search=di%20third').expect(200)).text.trimEnd().split('\n')).toHaveLength(2);
    await as(admin, '/access-requests/export?status=bogus').expect(400);
    await as(admin, '/access-requests/export?include_emails=maybe').expect(400);
  });

  it('include_emails=true returns full addresses and every export is audited with its row count and flags, not the search text', async () => {
    await seedRequests();
    const plain = await as(admin, '/access-requests/export?search=csv-cy').expect(200);
    expect(plain.text).not.toContain('csv-cy@example.com');
    const full = await as(admin, '/access-requests/export?include_emails=true').expect(200);
    expect(full.text).toContain('csv-cy@example.com');
    expect(full.text).toContain('csv-di@example.com');
    const events = await t.prisma.auditEvent.findMany({ where: { action: 'academy.requests.exported', actorUserId: admin.userId }, orderBy: { createdAt: 'asc' } }); // the audit table is append-only: scope to this test's admin
    expect(events).toHaveLength(2);
    expect(events[0]!.after).toMatchObject({ row_count: 1, status: 'all', search_used: true, include_emails: false, capped: false });
    expect(events[1]!.after).toMatchObject({ row_count: 3, include_emails: true });
    expect(JSON.stringify(events)).not.toContain('csv-cy');
    expect(events[1]).toMatchObject({ actorUserId: admin.userId });
  });

  it('an empty result is just the header', async () => {
    const res = await as(admin, '/access-requests/export').expect(200);
    expect(res.text.trimEnd().split('\n')).toHaveLength(1);
  });
});
