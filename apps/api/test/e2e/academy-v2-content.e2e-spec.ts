import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { copyFixture, editFile } from '../support/content.js';
import { BASE, answersFor, attemptBody, currentVersionId, getAs, learnerWithAccess, postAs } from '../support/learn.js';

const REAL = path.resolve(import.meta.dirname, '../../../../content/academy');
const A = '/api/v1/learn';

describe('academy v2 content publishing', () => {
  let t: TestApp; let publisher: PublishService;
  beforeAll(async () => { t = await createTestApp(); publisher = t.app.get(PublishService, { strict: false }); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  it('publishes the real pilot content, with competencies, proposed modules and the fictional capstone brief, idempotently', async () => {
    const first = await publisher.publish(REAL);
    expect(first.courses.map((c) => c.slug).sort()).toEqual(['prompt-engineering', 'prompt-engineering-pilot', 'relational-foundations', 'working-with-ai']);
    const snapshot = async () => ({
      lessonVersions: await t.prisma.lessonVersion.count(), courseVersions: await t.prisma.courseVersion.count(),
      questions: await t.prisma.question.count(), competencies: await t.prisma.competency.count(), links: await t.prisma.lessonCompetency.count(),
      capstones: await t.prisma.capstoneDefinition.count(),
    });
    const s1 = await snapshot();
    expect(s1.lessonVersions).toBe(33);
    expect(s1.competencies).toBe(26);
    expect(s1.capstones).toBe(2);
    const second = await publisher.publish(REAL);
    expect(second.courses.every((c) => c.lessonsCreated.length === 0 && c.courseVersion === 'unchanged')).toBe(true);
    expect(await snapshot()).toEqual(s1);

    const path0 = await t.prisma.learningPath.findUniqueOrThrow({ where: { slug: 'postgresql-foundations' } });
    expect((path0.proposedModules as { title: string }[]).length).toBe(6);
    const cap = await t.prisma.capstoneDefinition.findUniqueOrThrow({ where: { slug: 'postgresql-foundations-capstone' } });
    const brief = cap.clientBrief as { fictional: boolean; milestones: unknown[] };
    expect(brief.fictional).toBe(true);
    expect(brief.milestones).toHaveLength(8);
    // every lesson outcome is linked to at least one competency
    const lessons = await t.prisma.lesson.findMany({ include: { versions: { orderBy: { version: 'desc' }, take: 1 }, competencies: true } });
    for (const l of lessons) {
      const covered = new Set(l.competencies.flatMap((c) => c.outcomes as number[]));
      const n = (l.versions[0]!.outcomes as string[]).length;
      expect([...Array(n).keys()].filter((i) => !covered.has(i)), l.slug).toEqual([]);
    }
    // all published lessons stay draft
    expect(await t.prisma.lessonVersion.count({ where: { reviewStatus: { not: 'draft' } } })).toBe(0);
  });

  it('changing only competency links does not create a new lesson version', async () => {
    const dir = await copyFixture();
    await editFile(dir, 'competencies.yaml', () => '').catch(() => undefined);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(path.join(dir, 'competencies.yaml'), 'competencies:\n  - { slug: c1, title: C1, job_task: Do the first real task at work }\n  - { slug: c2, title: C2, job_task: Do the second real task at work }\n');
    for (const l of ['lesson-a', 'lesson-b', 'lesson-c']) {
      await editFile(dir, `courses/demo-course/lessons/${l}.md`, (s) => s.replace('requires: []', 'requires: ' + (l === 'lesson-a' ? '[]' : l === 'lesson-b' ? '[lesson-a]' : '[lesson-b]') + '\ncompetencies:\n  - { slug: c1, outcomes: [0, 1, 2, 3, 4] }'));
    }
    const fails = await publisher.publish(dir).then(() => null, (e: Error) => e.message);
    expect(fails).toMatch(/competenc|outcome/); // lessons have fewer than 5 outcomes: rejected, nothing written
    expect(await t.prisma.competency.count()).toBe(0);
  });

  describe('explain_why and debug_scenario in a real attempt', () => {
    const extra = `    - type: debug_scenario
      prompt: "Cause?"
      options: [{text: right, correct: true}, {text: w1, why: nope}, {text: w2, why: nope}]
      hint: look again
      explanation: because
      section: what-is-prime
      outcomes: [0]
    - type: explain_why
      prompt: "Explain why."
      hint: think
      explanation: The model answer.
      section: what-is-prime
      outcomes: [0]
`;
    it('scores debug_scenario like single choice, never scores explain_why, stores reflections privately', async () => {
      const dir = await copyFixture();
      await editFile(dir, 'courses/demo-course/lessons/lesson-a.md', (s) => s.replace(/\n---\n/, (m, off: number) => (off > 50 ? '\n' + extra + '---\n' : m)));
      await publisher.publish(dir);
      const a = await learnerWithAccess(t, 'a@example.com');
      const b = await learnerWithAccess(t, 'b@example.com');
      const qs = (await getAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment`).expect(200)).body;
      const types = qs.questions.map((q: { type: string }) => q.type);
      expect(types).toEqual(expect.arrayContaining(['debug_scenario', 'explain_why']));
      expect(qs.questions.find((q: { type: string }) => q.type === 'explain_why').options).toEqual([]);
      expect(JSON.stringify(qs)).not.toMatch(/The model answer|isCorrect/);

      await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/progress`).send({ action: 'viewed' }).expect(200);
      const versionId = await currentVersionId(t, 'lesson-a');
      const answers = await answersFor(t, versionId, 'correct'); // the helper answers explain_why with [] ...
      const explainId = qs.questions.find((q: { type: string }) => q.type === 'explain_why').id as string;
      delete answers[explainId]; // ...but an attempt must not need (or accept) an explain_why answer
      const res = (await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/attempts`).send(attemptBody(versionId, answers)).expect(201)).body.attempt;
      expect(res).toMatchObject({ passed: true, percent: 100 });
      expect(res.questions.map((q: { questionId: string }) => q.questionId)).not.toContain(explainId);

      // reflection: stores the text, returns the model answer, self-rating is separate; none of it affects the score
      const ref = (await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/reflections`).send({ questionId: explainId, response: 'Because of X' }).expect(201)).body;
      expect(ref.modelAnswerHtml).toContain('The model answer');
      await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/reflections`).send({ questionId: explainId, response: '   ' }).expect(400);
      await postAs(t, a.cookie, `${BASE}/lessons/lesson-a/assessment/reflections`).send({ questionId: qs.questions[0].id, response: 'x' }).expect(404); // not an explain_why
      await postAs(t, a.cookie, `${A}/reflections/${ref.id}/rating`).send({ selfRating: 'great' }).expect(400);
      expect((await postAs(t, a.cookie, `${A}/reflections/${ref.id}/rating`).send({ selfRating: 'partly' }).expect(200)).body.selfRating).toBe('partly');
      await postAs(t, b.cookie, `${A}/reflections/${ref.id}/rating`).send({ selfRating: 'got_it' }).expect(404);
      expect((await t.prisma.reflectionResponse.findUniqueOrThrow({ where: { id: ref.id } })).selfRating).toBe('partly');
      expect(await t.prisma.assessmentAttempt.count()).toBe(1);
    });
  });
});
