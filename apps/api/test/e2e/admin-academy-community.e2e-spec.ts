import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { createLearner, get, loginCookie, post } from '../support/http.js';
import { getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';
import { assertNoLearnerPrivateData } from '../support/learner-private.js';
import { createStaff, type Staff } from '../support/staff.js';

const ADMIN = '/api/v1/admin/academy';
const ACADEMY = '/api/v1/academy';
const CAP = '/api/v1/learn/capstone/demo-path-capstone';
let t: TestApp;
let admin: Staff;
let instructor: Staff;

const put = (cookie: string, path: string) => request(t.app.getHttpServer()).put(path).set('Origin', 'http://localhost:3000').set('X-Frixel-Request', '1').set('Cookie', cookie);
const as = (s: Staff, path: string) => get(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const asPost = (s: Staff, path: string) => post(t.app, `${ADMIN}${path}`).set('Cookie', s.cookie);
const audits = (action: string, targetId: string) => t.prisma.auditEvent.findMany({ where: { action, targetId } });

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
  admin = await createStaff(t, 'com-admin@example.com', 'admin');
  instructor = await createStaff(t, 'com-inst@example.com', 'instructor');
});

/** A learner who left feedback, started the capstone, submitted stage 1 and published a portfolio. */
async function seedLearner(email: string, name: string, slug: string) {
  const l = await learnerWithAccess(t, email, true, { displayName: name });
  await postAs(t, l.cookie, `${ACADEMY}/me/feedback`).send({ text: `${name} says module 2 is great`, page: '/learn/map' }).expect(201);
  await postAs(t, l.cookie, `${CAP}/project`).send({ title: `${name}'s ledger`, summary: 'A small ledger app with a relational model.' }).expect(200);
  await postAs(t, l.cookie, `${CAP}/milestones/1/submissions`).send({ links: ['https://github.com/example/repo'], notes: 'Shared with reviewers.' }).expect(201);
  const project = await t.prisma.learnerProject.findFirstOrThrow({ where: { userId: l.userId } });
  const P = `${ACADEMY}/me/portfolio`;
  await put(l.cookie, P).send({ slug, headline: `${name} builds`, items: [{ kind: 'capstone_project', refId: project.id }] }).expect(200);
  await postAs(t, l.cookie, `${P}/consent`).send({ confirm: true }).expect(200);
  const portfolio = await t.prisma.portfolio.findFirstOrThrow({ where: { userId: l.userId } });
  return { ...l, projectId: project.id, portfolioId: portfolio.id, slug };
}

describe('authorisation', () => {
  const adminOnly = ['/feedback', '/portfolios'];
  const staff = ['/capstones', '/capstones/demo-path-capstone/projects', '/outcomes-preview'];

  it.each(adminOnly)('%s: 401, 403 learner, 403 instructor, 200 admin', async (route) => {
    await get(t.app, `${ADMIN}${route}`).expect(401);
    await createLearner(t, 'com-learner@example.com');
    const learnerCookie = await loginCookie(t, 'com-learner@example.com'); // resolve before building the request
    await get(t.app, `${ADMIN}${route}`).set('Cookie', learnerCookie).expect(403);
    await as(instructor, route).expect(403);
    assertNoLearnerPrivateData((await as(admin, route).expect(200)).body, route);
  });

  it.each(staff)('%s: 401, 403 learner, 200 instructor and admin', async (route) => {
    await get(t.app, `${ADMIN}${route}`).expect(401);
    await createLearner(t, 'com-learner2@example.com');
    const learnerCookie = await loginCookie(t, 'com-learner2@example.com');
    await get(t.app, `${ADMIN}${route}`).set('Cookie', learnerCookie).expect(403);
    await as(instructor, route).expect(200);
    assertNoLearnerPrivateData((await as(admin, route).expect(200)).body, route);
  });

  it('mutations: 401, 403 learner, 403 instructor', async () => {
    const id = '0197a0aa-0000-7000-8000-000000000001';
    await createLearner(t, 'com-mut-learner@example.com');
    const learnerCookie = await loginCookie(t, 'com-mut-learner@example.com');
    for (const [path, body] of [[`/feedback/${id}/triage`, { status: 'done' }], [`/portfolios/${id}/hide`, { reason: 'x' }], [`/portfolios/${id}/unhide`, { reason: 'x' }]] as const) {
      await post(t.app, `${ADMIN}${path}`).send(body).expect(401);
      await post(t.app, `${ADMIN}${path}`).set('Cookie', learnerCookie).send(body).expect(403);
      await asPost(instructor, path).send(body).expect(403);
    }
  });
});

describe('feedback triage', () => {
  it('lists new items first with masked emails, triages with a note, audits lengths only, filters by status', async () => {
    const ada = await seedLearner('fb-ada@example.com', 'Ada', 'ada-builds');
    await seedLearner('fb-bea@example.com', 'Bea', 'bea-builds');
    const list = await as(admin, '/feedback').expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items[0]).toMatchObject({ status: 'new', staff_note: '', triaged_at: null, page: '/learn/map', learner: { display_name: 'Bea' } });
    expect(list.body.items[0].learner.email_masked).toContain('•');
    expect(JSON.stringify(list.body)).not.toContain('fb-bea@example.com');

    const id = list.body.items.find((i: { learner: { user_id: string } }) => i.learner.user_id === ada.userId).id as string;
    const note = 'Will fix in the week 3 review SECRET-NOTE-TEXT';
    const done = await asPost(admin, `/feedback/${id}/triage`).send({ status: 'planned', note }).expect(200);
    expect(done.body).toMatchObject({ id, status: 'planned', staff_note: note, learner: { display_name: 'Ada' } });
    expect(done.body.triaged_at).toBeTruthy();
    const [event] = await audits('academy.feedback.triaged', id);
    expect(event).toMatchObject({ actorUserId: admin.userId, before: { status: 'new', note_length: 0 }, after: { status: 'planned', note_length: note.length } });
    expect(JSON.stringify(event)).not.toContain('SECRET-NOTE-TEXT');

    expect((await as(admin, '/feedback').expect(200)).body.items).toHaveLength(1); // default view = new
    expect((await as(admin, '/feedback?status=planned').expect(200)).body.items.map((i: { id: string }) => i.id)).toEqual([id]);
    expect((await as(admin, '/feedback?status=all').expect(200)).body.items).toHaveLength(2);

    // status only: the note is kept; an explicit empty note clears it
    await asPost(admin, `/feedback/${id}/triage`).send({ status: 'done' }).expect(200);
    expect((await as(admin, '/feedback?status=done').expect(200)).body.items[0].staff_note).toBe(note);
    await asPost(admin, `/feedback/${id}/triage`).send({ status: 'wont_do', note: '' }).expect(200);
    expect((await as(admin, '/feedback?status=wont_do').expect(200)).body.items[0].staff_note).toBe('');
  });

  it('paginates with a keyset cursor', async () => {
    await seedLearner('pg-a@example.com', 'Ann', 'ann-builds');
    await seedLearner('pg-b@example.com', 'Bob', 'bob-builds');
    const p1 = await as(admin, '/feedback?limit=1').expect(200);
    expect(p1.body.items).toHaveLength(1);
    const p2 = await as(admin, `/feedback?limit=1&cursor=${p1.body.next_cursor as string}`).expect(200);
    expect(p2.body.items).toHaveLength(1);
    expect(p2.body.items[0].id).not.toBe(p1.body.items[0].id);
    expect(p2.body.next_cursor).toBeNull();
  });

  it('validation and 404', async () => {
    const ada = await seedLearner('v-ada@example.com', 'Ada', 'v-ada');
    const id = (await as(admin, '/feedback').expect(200)).body.items[0].id as string;
    await asPost(admin, `/feedback/${id}/triage`).send({ status: 'bogus' }).expect(400);
    await asPost(admin, `/feedback/${id}/triage`).send({}).expect(400);
    await asPost(admin, `/feedback/${id}/triage`).send({ status: 'done', note: 'x'.repeat(1001) }).expect(400);
    await asPost(admin, '/feedback/not-a-uuid/triage').send({ status: 'done' }).expect(400);
    await asPost(admin, '/feedback/0197a0aa-0000-7000-8000-000000000001/triage').send({ status: 'done' }).expect(404);
    await as(admin, '/feedback?status=bogus').expect(400);
    expect(await t.prisma.pilotFeedback.count({ where: { status: 'new' } })).toBe(1);
    void ada;
  });

  it('rolls the status change back when the audit row cannot be written', async () => {
    await seedLearner('rb-ada@example.com', 'Ada', 'rb-ada');
    const id = (await as(admin, '/feedback').expect(200)).body.items[0].id as string;
    vi.spyOn(t.app.get(AuditService, { strict: false }), 'record').mockRejectedValueOnce(new Error('audit down'));
    await asPost(admin, `/feedback/${id}/triage`).send({ status: 'done', note: 'n' }).expect(500);
    expect(await t.prisma.pilotFeedback.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'new', staffNote: '', triagedAt: null });
  });

  it('the database rejects an unknown status and an over-long note', async () => {
    await seedLearner('db-ada@example.com', 'Ada', 'db-ada');
    const row = await t.prisma.pilotFeedback.findFirstOrThrow();
    await expect(t.prisma.pilotFeedback.update({ where: { id: row.id }, data: { status: 'weird' } })).rejects.toThrow();
    await expect(t.prisma.pilotFeedback.update({ where: { id: row.id }, data: { staffNote: 'n'.repeat(1001) } })).rejects.toThrow();
  });
});

describe('portfolio moderation', () => {
  it('lists public portfolios only, hides with a reason (public 404, owner sees why), unhides', async () => {
    const ada = await seedLearner('pf-ada@example.com', 'Ada', 'ada-public');
    const priv = await learnerWithAccess(t, 'pf-private@example.com', true, { displayName: 'Private Pat' });
    await postAs(t, priv.cookie, `${CAP}/project`).send({ title: 'Pat project', summary: 'A small ledger app with a relational model.' }).expect(200);
    const patProject = await t.prisma.learnerProject.findFirstOrThrow({ where: { userId: priv.userId } });
    await put(priv.cookie, `${ACADEMY}/me/portfolio`).send({ slug: 'pat-private', headline: 'x', items: [{ kind: 'capstone_project', refId: patProject.id }] }).expect(200); // saved, never consented

    const list = await as(admin, '/portfolios').expect(200);
    expect(list.body.items).toHaveLength(1); // the private one is never listed
    expect(list.body.items[0]).toMatchObject({ id: ada.portfolioId, slug: 'ada-public', headline: 'Ada builds', item_count: 1, hidden_at: null, hidden_reason: null });
    expect(list.body.items[0].public_url).toMatch(/\/academy\/p\/ada-public$/);
    expect(list.body.items[0].learner).toMatchObject({ user_id: ada.userId, display_name: 'Ada' });
    expect(JSON.stringify(list.body)).not.toContain('pf-ada@example.com');
    await get(t.app, `${ACADEMY}/portfolios/ada-public`).expect(200);

    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({}).expect(400); // reason required
    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({ reason: 'x'.repeat(501) }).expect(400);
    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({ reason: 'Contains a client name' }).expect(204);
    await get(t.app, `${ACADEMY}/portfolios/ada-public`).expect(404); // indistinguishable from private
    const mine = await getAs(t, ada.cookie, `${ACADEMY}/me/portfolio`).expect(200);
    expect(mine.body.portfolio.hidden).toMatchObject({ reason: 'Contains a client name', at: expect.any(String) as string });
    expect((await as(admin, '/portfolios?state=public').expect(200)).body.items).toHaveLength(0);
    const hidden = await as(admin, '/portfolios?state=hidden').expect(200);
    expect(hidden.body.items[0]).toMatchObject({ id: ada.portfolioId, hidden_reason: 'Contains a client name' });
    expect(hidden.body.items[0].hidden_at).toBeTruthy();

    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({ reason: 'again' }).expect(409); // already hidden
    expect((await audits('academy.portfolio.hidden', ada.portfolioId))[0]).toMatchObject({ reason: 'Contains a client name', after: { state: 'hidden' } });

    await asPost(admin, `/portfolios/${ada.portfolioId}/unhide`).send({}).expect(400);
    await asPost(admin, `/portfolios/${ada.portfolioId}/unhide`).send({ reason: 'Client name removed' }).expect(204);
    await get(t.app, `${ACADEMY}/portfolios/ada-public`).expect(200);
    expect((await getAs(t, ada.cookie, `${ACADEMY}/me/portfolio`).expect(200)).body.portfolio.hidden).toBeNull();
    await asPost(admin, `/portfolios/${ada.portfolioId}/unhide`).send({ reason: 'again' }).expect(409); // not hidden
    expect(await audits('academy.portfolio.unhidden', ada.portfolioId)).toHaveLength(1);
  });

  it('a private or unknown portfolio cannot be hidden (409 / 404)', async () => {
    const priv = await learnerWithAccess(t, 'pf2-private@example.com', true);
    await postAs(t, priv.cookie, `${CAP}/project`).send({ title: 'Private project', summary: 'A small ledger app with a relational model.' }).expect(200);
    const project = await t.prisma.learnerProject.findFirstOrThrow({ where: { userId: priv.userId } });
    await put(priv.cookie, `${ACADEMY}/me/portfolio`).send({ slug: 'pat-two', headline: 'x', items: [{ kind: 'capstone_project', refId: project.id }] }).expect(200);
    const portfolio = await t.prisma.portfolio.findFirstOrThrow({ where: { userId: priv.userId } });
    await asPost(admin, `/portfolios/${portfolio.id}/hide`).send({ reason: 'r' }).expect(409);
    await asPost(admin, '/portfolios/0197a0aa-0000-7000-8000-000000000001/hide').send({ reason: 'r' }).expect(404);
    await asPost(admin, '/portfolios/0197a0aa-0000-7000-8000-000000000001/unhide').send({ reason: 'r' }).expect(404);
  });

  it('a hidden portfolio stays hidden when the learner revokes and consents again', async () => {
    const ada = await seedLearner('pf3-ada@example.com', 'Ada', 'ada-three');
    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({ reason: 'Review' }).expect(204);
    await postAs(t, ada.cookie, `${ACADEMY}/me/portfolio/revoke`).expect(200);
    await postAs(t, ada.cookie, `${ACADEMY}/me/portfolio/consent`).send({ confirm: true }).expect(200);
    await get(t.app, `${ACADEMY}/portfolios/ada-three`).expect(404);
  });

  it('rolls the hide back when the audit row cannot be written', async () => {
    const ada = await seedLearner('pf4-ada@example.com', 'Ada', 'ada-four');
    vi.spyOn(t.app.get(AuditService, { strict: false }), 'record').mockRejectedValueOnce(new Error('audit down'));
    await asPost(admin, `/portfolios/${ada.portfolioId}/hide`).send({ reason: 'Review' }).expect(500);
    expect((await t.prisma.portfolio.findUniqueOrThrow({ where: { id: ada.portfolioId } })).hiddenAt).toBeNull();
    await get(t.app, `${ACADEMY}/portfolios/ada-four`).expect(200);
  });

  it('the database rejects a blank or over-long hidden reason', async () => {
    const ada = await seedLearner('pf5-ada@example.com', 'Ada', 'ada-five');
    await expect(t.prisma.portfolio.update({ where: { id: ada.portfolioId }, data: { hiddenReason: '   ' } })).rejects.toThrow();
    await expect(t.prisma.portfolio.update({ where: { id: ada.portfolioId }, data: { hiddenReason: 'r'.repeat(501) } })).rejects.toThrow();
  });
});

describe('capstones', () => {
  it('counts learners per stage and lists projects with their current stage', async () => {
    const ada = await seedLearner('cp-ada@example.com', 'Ada', 'cp-ada');
    const bea = await learnerWithAccess(t, 'cp-bea@example.com', true, { displayName: 'Bea' });
    await postAs(t, bea.cookie, `${CAP}/project`).send({ title: 'Bea ledger', summary: 'Just started on the discovery stage.' }).expect(200);

    const defs = await as(instructor, '/capstones').expect(200);
    const def = defs.body.items.find((d: { slug: string }) => d.slug === 'demo-path-capstone');
    expect(def).toMatchObject({ projects: 2, path_slug: 'demo-path' });
    expect(def.by_stage).toHaveLength(8);
    expect(def.by_stage[0]).toMatchObject({ stage: 1, stage_key: 'discovery', submitted: 1, in_progress: 1, accepted: 0 }); // Ada submitted, Bea is working
    expect(def.by_stage[1]).toMatchObject({ stage: 2, submitted: 0, in_progress: 0, accepted: 0 });

    const projects = await as(instructor, '/capstones/demo-path-capstone/projects').expect(200);
    expect(projects.body.items).toHaveLength(2);
    const adas = projects.body.items.find((p: { learner: { user_id: string } }) => p.learner.user_id === ada.userId);
    expect(adas).toMatchObject({ project_id: ada.projectId, current_stage: 1, current_stage_key: 'discovery', status: 'submitted', learner: { display_name: 'Ada' } });
    expect(adas.last_submission_at).toBeTruthy();
    expect(projects.body.items.find((p: { learner: { user_id: string } }) => p.learner.user_id === bea.userId)).toMatchObject({ status: 'not_started', last_submission_at: null });
    expect(JSON.stringify(projects.body)).not.toContain('cp-ada@example.com');

    const p1 = await as(admin, '/capstones/demo-path-capstone/projects?limit=1').expect(200);
    expect(p1.body.next_cursor).toBeTruthy();
    const p2 = await as(admin, `/capstones/demo-path-capstone/projects?limit=1&cursor=${p1.body.next_cursor as string}`).expect(200);
    expect(p2.body.items).toHaveLength(1);
    expect(p2.body.items[0].project_id).not.toBe(p1.body.items[0].project_id);
  });

  it('404 for an unknown or malformed capstone', async () => {
    await as(admin, '/capstones/nope/projects').expect(404);
    await as(admin, '/capstones/Not%20Valid/projects').expect(404);
  });
});

describe('outcomes preview', () => {
  it('equals the public outcomes response plus the number of suppressed figures and as_of', async () => {
    await seedLearner('oc-ada@example.com', 'Ada', 'oc-ada');
    const preview = (await as(admin, '/outcomes-preview').expect(200)).body;
    const pub = (await get(t.app, `${ACADEMY}/outcomes`).expect(200)).body;
    const { suppressed, as_of, ...rest } = preview;
    expect({ ...rest, asOf: undefined }).toEqual({ ...pub, asOf: undefined });
    expect(as_of).toBe(preview.asOf);
    const figures = Object.values(pub.figures) as { status: string }[];
    expect(suppressed).toBe(figures.filter((f) => f.status === 'not_enough_data').length);
    expect(suppressed).toBeGreaterThan(0); // one learner is far below the 10-learner rule
    expect(JSON.stringify(preview)).not.toMatch(/oc-ada|Ada/);
  });
});
