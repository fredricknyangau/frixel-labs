import path from 'node:path';
import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { describe, expect, it } from 'vitest';
import { ContentValidationError } from '../../src/modules/academy/content/content-loader.js';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';

const REAL = path.resolve(import.meta.dirname, '../../../../content/academy');
const FIXTURE = path.resolve(import.meta.dirname, '../fixtures/content');
const publisher = new PublishService({} as never, {} as never, {} as never); // validate() touches no database

async function fixtureCopy(extra: Record<string, string> = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'frixel-v2-'));
  await cp(FIXTURE, dir, { recursive: true });
  for (const [file, text] of Object.entries(extra)) await writeFile(path.join(dir, file), text);
  return dir;
}
const problems = async (dir: string) => {
  try { await publisher.validate(dir); return []; } catch (e) { if (e instanceof ContentValidationError) return e.problems; throw e; }
};

describe('real pilot content (content/academy)', () => {
  it('validates', async () => { await expect(publisher.validate(REAL)).resolves.toBeTruthy(); });

  it('every question has a hint and every wrong option explains its misconception', async () => {
    const content = await publisher.validate(REAL);
    const missing: string[] = [];
    for (const course of content.courses.values()) for (const lesson of course.lessons.values()) {
      for (const [i, q] of (lesson.frontMatter.quiz?.questions ?? []).entries()) {
        const where = `${lesson.frontMatter.slug} Q${i + 1}`;
        if (!q.hint) missing.push(`${where}: no hint`);
        if (q.type === 'true_false') { if (!(q.answer ? q.feedback_false : q.feedback_true)) missing.push(`${where}: no misconception for the wrong choice`); }
        else if (q.type !== 'explain_why') for (const o of q.options ?? []) if (!o.correct && !o.why) missing.push(`${where}: option "${o.text}" has no misconception`);
      }
    }
    expect(missing).toEqual([]);
  });

  // Hand-off v3 (2026-11-07): the prompt-engineering-pilot course is a map of draft STUBS (outline only, marked with a
  // "Draft stub" warning) plus lesson 2.1, whose two end-of-lesson questions come from the approved Session board and are
  // single_choice. Everything else keeps the full rule below.
  const isStub = (body: string) => /^::: warning Draft stub/m.test(body);
  const BOARD_LESSONS = new Set(['instructions-a-model-cant-misread']);

  it('every pilot lesson has a debug_scenario, an explain_why, a margin note and a retrieval block per concept section', async () => {
    const content = await publisher.validate(REAL);
    for (const course of content.courses.values()) for (const lesson of course.lessons.values()) {
      if (isStub(lesson.body)) continue;
      if (BOARD_LESSONS.has(lesson.frontMatter.slug)) {
        expect(lesson.frontMatter.quiz?.questions, lesson.file).toHaveLength(2);
        expect(lesson.body, lesson.file).toMatch(/^::: margin/m);
        for (const section of lesson.body.split(/^## /m).slice(1)) expect(section, `${lesson.file}: "${section.split('\n')[0]}" has no retrieval`).toMatch(/^::: retrieval/m);
        continue;
      }
      const types = (lesson.frontMatter.quiz?.questions ?? []).map((q) => q.type);
      expect(types, lesson.file).toContain('debug_scenario');
      expect(types, lesson.file).toContain('explain_why');
      expect(lesson.body, lesson.file).toMatch(/^::: margin/m);
      const concept = lesson.body.split(/^## /m).slice(1).filter((s) => !/^(Worked example|Try it)/.test(s));
      for (const section of concept) expect(section, `${lesson.file}: "${section.split('\n')[0]}" has no retrieval`).toMatch(/^::: retrieval/m);
    }
  });

  it('every lesson outcome maps to a competency with a real job task, and every review status is draft', async () => {
    const content = await publisher.validate(REAL);
    expect(content.competencies.size).toBeGreaterThan(0);
    for (const c of content.competencies.values()) expect(c.job_task.length).toBeGreaterThan(20);
    for (const course of content.courses.values()) for (const lesson of course.lessons.values()) {
      const mapped = new Set(lesson.frontMatter.competencies.flatMap((c) => c.outcomes));
      expect([...lesson.frontMatter.outcomes.keys()].filter((i) => !mapped.has(i)), lesson.file).toEqual([]);
      expect(lesson.frontMatter.review_status).toBe('draft');
    }
  });

  it('has a fictional capstone brief covering all eight stages, and no pricing language anywhere', async () => {
    const content = await publisher.validate(REAL);
    for (const slug of ['postgresql-foundations', 'prompt-engineering']) {
      const cap = content.capstones.get(slug)!;
      expect(cap.brief.fictional, slug).toBe(true);
      expect(cap.brief.client.toLowerCase()).toContain('fictional');
      expect(cap.brief.milestones).toHaveLength(8);
    }
    // M-Pesa is allowed as an everyday example (2026-11-07, Prompt Engineering path); prices and payments are not.
    const all = JSON.stringify([...content.courses.values()].map((c) => [c.definition, [...c.lessons.values()].map((l) => [l.frontMatter, l.body])])) + JSON.stringify([...content.capstones.values()]);
    expect(all).not.toMatch(/\b(price|pricing|paywall|premium|subscription|KES|USD)\b/i);
  });

  it('keeps the prompt-engineering-pilot map complete: modules 00-05, 23 lessons, stubs say so, only 2.1 is written', async () => {
    const content = await publisher.validate(REAL);
    const course = content.courses.get('prompt-engineering-pilot')!;
    expect(course.definition.modules.map((m) => m.slug.slice(0, 2))).toEqual(['00', '01', '02', '03', '04', '05']);
    expect(course.lessons.size).toBe(23);
    const written = [...course.lessons.values()].filter((l) => !isStub(l.body)).map((l) => l.frontMatter.slug);
    expect(written).toEqual(['instructions-a-model-cant-misread']);
    for (const l of course.lessons.values()) expect(l.frontMatter.review_status).toBe('draft');
    const path = content.paths.find((p) => p.slug === 'prompt-engineering')!;
    expect(path.courses[0]!.slug).toBe('prompt-engineering-pilot'); // the default pilot path starts with the map
  });

  it('proposes depth modules with outcomes only', async () => {
    const path0 = (await publisher.validate(REAL)).paths.find((p) => p.slug === 'postgresql-foundations')!;
    expect(path0.proposed_modules.map((m) => m.title)).toEqual(expect.arrayContaining(['Querying with SQL', 'Transactions and locking', 'Indexes and query plans', 'Testing database code', 'Security basics for data', 'Operating a database']));
  });
});

describe('Prompt Engineering path content', () => {
  it('has six draft lessons in two modules and six proposed modules, and names no third-party framework', async () => {
    const content = await publisher.validate(REAL);
    const course = content.courses.get('prompt-engineering')!;
    expect(course.lessons.size).toBe(6);
    const path0 = content.paths.find((p) => p.slug === 'prompt-engineering')!;
    expect(path0.proposed_modules).toHaveLength(6);
    expect(path0.status).toBe('published');
    expect(content.paths.find((p) => p.slug === 'postgresql-foundations')!.status).toBe('in_review');
    for (const l of course.lessons.values()) expect(l.body, l.file).toMatch(/\| Before \| After \| Why it's better \|/);
  });
});

describe('content validation rejects bad v2 content', () => {
  const lessonQuiz = (q: string) => `---\nslug: lesson-a\ntitle: A\nestimated_minutes: 5\noutcomes: [One]\nprerequisites_text: []\nrequires: []\nreview_status: draft\nsummary: s\nnext_step: n\nquiz:\n  pass_mark: 50\n  questions:\n${q}\n---\n## Body\n\ntext\n`;
  it('rejects an explain_why with options, a quiz of only explain_why, and a bad debug_scenario', async () => {
    const withOpts = await problems(await fixtureCopy({ 'courses/demo-course/lessons/lesson-a.md': lessonQuiz("    - type: explain_why\n      prompt: Why?\n      options: [{text: a, correct: true}]\n      explanation: Because.\n      section: body\n      outcomes: [0]") }));
    expect(withOpts.join('\n')).toMatch(/explain_why must not define options/);
    const onlyReflection = await problems(await fixtureCopy({ 'courses/demo-course/lessons/lesson-a.md': lessonQuiz("    - type: explain_why\n      prompt: Why?\n      explanation: Because.\n      section: body\n      outcomes: [0]") }));
    expect(onlyReflection.join('\n')).toMatch(/at least one auto-scored question/);
    const twoCorrect = await problems(await fixtureCopy({ 'courses/demo-course/lessons/lesson-a.md': lessonQuiz("    - type: debug_scenario\n      prompt: Cause?\n      options: [{text: a, correct: true}, {text: b, correct: true}, {text: c}]\n      explanation: x\n      section: body\n      outcomes: [0]") }));
    expect(twoCorrect.join('\n')).toMatch(/exactly 1 correct option/);
  });
  it('rejects unknown competencies, unmapped outcomes, and competencies without a file', async () => {
    const comps = 'competencies:\n  - { slug: known, title: Known, job_task: Do the known thing at work }\n';
    const dir = await fixtureCopy({ 'competencies.yaml': comps });
    expect((await problems(dir)).join('\n')).toMatch(/maps to no competency/);
    const noFile = await fixtureCopy({ 'courses/demo-course/lessons/lesson-a.md': lessonQuiz('').replace('requires: []', 'requires: []\ncompetencies: [{slug: ghost, outcomes: [0]}]').replace(/quiz:[\s\S]*?---\n## Body/, '---\n## Body') });
    expect((await problems(noFile)).join('\n')).toMatch(/competencies\.yaml does not exist/);
  });
  it('rejects a capstone brief that is not labelled fictional or misses a stage', async () => {
    const base = (fict: string, stages: string) => `title: T\nlevel: foundation\nsummary: s\nbrief:\n  fictional: ${fict}\n  client: C\n  problem: P\n  users: [u]\n  constraints: [c]\n  acceptance_criteria: [a]\n  milestones:\n${stages}\n  decision_record_template: d\n  ai_disclosure_template: a\n`;
    const eight = ['discovery', 'requirements', 'design', 'development', 'verification', 'release', 'operations', 'evaluation'].map((s) => `    - { stage: ${s}, deliverable: d }`).join('\n');
    expect((await problems(await fixtureCopy({ 'paths/demo-path/capstone.yaml': base('false', eight) }))).join('\n')).toMatch(/fictional/);
    expect((await problems(await fixtureCopy({ 'paths/demo-path/capstone.yaml': base('true', '    - { stage: discovery, deliverable: d }') }))).join('\n')).toMatch(/cover all 8/);
    expect(await problems(await fixtureCopy({ 'paths/demo-path/capstone.yaml': base('true', eight) }))).toEqual([]);
  });
});
