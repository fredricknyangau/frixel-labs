import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CapstoneService } from '../../src/modules/academy/services/capstone.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { getAs, learnerWithAccess, postAs, publishFixture } from '../support/learn.js';

const SLUG = 'demo-path-capstone';
const API = `/api/v1/learn/capstone/${SLUG}`;
const evidence = { links: ['https://github.com/example/repo'], notes: 'Problem statement and discovery notes.' };

describe('capstone pilot foundation', () => {
  let t: TestApp;
  let svc: CapstoneService;
  beforeAll(async () => { t = await createTestApp(); svc = t.app.get(CapstoneService, { strict: false }); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await publishFixture(t);
    await svc.seedPilotDefinition('demo-path');
  });

  const startProject = (cookie: string) => postAs(t, cookie, `${API}/project`).send({ title: 'My database app', summary: 'A small app with a relational model.' });
  const pending = async () => (await svc.pendingSubmissions());

  it('requires access: not enrolled => 404 for everything', async () => {
    const { cookie } = await learnerWithAccess(t, 'out@example.com', false);
    await getAs(t, cookie, API).expect(404);
    await startProject(cookie).expect(404);
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(404);
    await getAs(t, cookie, `${API}/milestones/1`).expect(404);
  });

  it('shows the definition and the 8 SDLC stages before a project exists', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    const res = (await getAs(t, cookie, API).expect(200)).body;
    expect(res.stages.map((s: { key: string }) => s.key)).toEqual(['discovery', 'requirements', 'design', 'development', 'verification', 'release', 'operations', 'evaluation']);
    expect(res.project).toBeNull();
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(404); // no project yet
  });

  it('creates one project with 8 milestones; creating twice is harmless', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    await startProject(cookie).expect(200);
    const again = (await startProject(cookie).expect(200)).body;
    expect(again.project.milestones).toHaveLength(8);
    expect(again.project.milestones.every((m: { status: string }) => m.status === 'not_started')).toBe(true);
    expect(await t.prisma.learnerProject.count()).toBe(1);
    await postAs(t, cookie, `${API}/project`).send({ title: 'x', summary: 'too short' }).expect(400);
  });

  it('submission -> revision -> resubmission -> acceptance keeps the full history', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    await startProject(cookie);
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(201);
    expect((await getAs(t, cookie, API)).body.project.milestones[0].status).toBe('submitted');
    // cannot resubmit while waiting for review
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(409);

    const [first] = await pending();
    expect(first).toMatchObject({ stage: 1, version: 1 });
    await svc.review({ submissionId: first!.submissionId, reviewer: 'cli:test', decision: 'revision_requested', scores: { problem_understanding: 2 }, feedback: 'Name the target user.' });
    expect((await getAs(t, cookie, API)).body.project.milestones[0].status).toBe('revision_requested');

    await postAs(t, cookie, `${API}/milestones/1/submissions`).send({ links: ['https://example.com/v2'], notes: 'Added the target user.' }).expect(201);
    const [second] = await pending();
    expect(second).toMatchObject({ version: 2 });
    await svc.review({ submissionId: second!.submissionId, reviewer: 'cli:test', decision: 'accepted', scores: { problem_understanding: 3, requirements: 3 }, feedback: 'Clear.' });

    const history = (await getAs(t, cookie, `${API}/milestones/1`).expect(200)).body;
    expect(history.status).toBe('accepted');
    expect(history.submissions.map((s: { version: number }) => s.version)).toEqual([2, 1]); // nothing lost
    expect(history.submissions[1].review).toMatchObject({ decision: 'revision_requested', feedback: 'Name the target user.' });
    expect(history.submissions[0].review.decision).toBe('accepted');
    // accepted => closed
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(409);
  });

  it('validates links and rejects secrets-in-URLs, bad stages and unknown fields', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    await startProject(cookie);
    for (const links of [['javascript:alert(1)'], ['https://user:pw@example.com'], ['not a url'], Array(6).fill('https://a.example'), 'x']) {
      const r = await postAs(t, cookie, `${API}/milestones/1/submissions`).send({ links, notes: 'n' });
      expect(r.status, JSON.stringify(links)).toBe(400);
    }
    await postAs(t, cookie, `${API}/milestones/9/submissions`).send(evidence).expect(404);
    await postAs(t, cookie, `${API}/milestones/abc/submissions`).send(evidence).expect(400);
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send({ ...evidence, status: 'accepted' }).expect(400); // learner cannot set status
    expect(await t.prisma.milestoneSubmission.count()).toBe(0);
  });

  it("learners cannot see each other's projects or history", async () => {
    const a = await learnerWithAccess(t, 'a@example.com');
    const b = await learnerWithAccess(t, 'b@example.com');
    await startProject(a.cookie);
    await postAs(t, a.cookie, `${API}/milestones/1/submissions`).send(evidence).expect(201);
    expect((await getAs(t, b.cookie, API).expect(200)).body.project).toBeNull();
    await getAs(t, b.cookie, `${API}/milestones/1`).expect(404);
    await postAs(t, b.cookie, `${API}/milestones/1/submissions`).send(evidence).expect(404);
  });

  it('concurrent submissions for one milestone: exactly one wins', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    await startProject(cookie);
    const rs = await Promise.all(Array.from({ length: 5 }, () => postAs(t, cookie, `${API}/milestones/2/submissions`).send(evidence)));
    expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
    expect(rs.filter((r) => r.status === 409)).toHaveLength(4);
    expect(await t.prisma.milestoneSubmission.count()).toBe(1);
  });

  it('review rules: valid scores, feedback required, latest-awaiting only, once, and immutable', async () => {
    const { cookie } = await learnerWithAccess(t, 'a@example.com');
    await startProject(cookie);
    await postAs(t, cookie, `${API}/milestones/1/submissions`).send(evidence).expect(201);
    const [s] = await pending();
    const base = { submissionId: s!.submissionId, reviewer: 'cli:test', feedback: 'ok' };
    await expect(svc.review({ ...base, decision: 'accepted', scores: { design_judgement: 1 } })).rejects.toThrow(/not valid/);
    await expect(svc.review({ ...base, decision: 'accepted', scores: { bogus: 3 } })).rejects.toThrow(/not valid/);
    await expect(svc.review({ ...base, decision: 'accepted', scores: { design_judgement: 3 }, feedback: '  ' })).rejects.toThrow(/not valid/);
    await svc.review({ ...base, decision: 'accepted', scores: { design_judgement: 3 } });
    await expect(svc.review({ ...base, decision: 'accepted', scores: { design_judgement: 3 } })).rejects.toThrow(/latest submission|already reviewed/);
    const review = await t.prisma.review.findFirstOrThrow();
    await expect(t.prisma.review.update({ where: { id: review.id }, data: { decision: 'revision_requested' } })).rejects.toThrow(/immutable/);
    await expect(t.prisma.milestoneSubmission.update({ where: { id: s!.submissionId }, data: { notes: 'edited' } })).rejects.toThrow(/immutable/);
    await expect(svc.review({ ...base, submissionId: '00000000-0000-7000-8000-000000000000', decision: 'accepted', scores: { design_judgement: 3 } })).rejects.toThrow(/not found/i);
  });
});
