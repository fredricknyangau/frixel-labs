import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ContentValidationError } from '../../src/modules/academy/content/content-loader.js';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { copyFixture, editFile, FIXTURE_DIR } from '../support/content.js';
import { get } from '../support/http.js';

describe('academy content publishing and public catalogue', () => {
  let t: TestApp;
  let publisher: PublishService;
  beforeAll(async () => {
    t = await createTestApp();
    publisher = t.app.get(PublishService, { strict: false });
  });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  const counts = async () => ({
    lessonVersions: await t.prisma.lessonVersion.count(),
    courseVersions: await t.prisma.courseVersion.count(),
    questions: await t.prisma.question.count(),
  });

  describe('publish', () => {
    it('publishes the fixture and is idempotent', async () => {
      const first = await publisher.publish(FIXTURE_DIR);
      expect(first.courses[0]!.lessonsCreated).toEqual(['lesson-a', 'lesson-b', 'lesson-c']);
      const after1 = await counts();
      expect(after1).toEqual({ lessonVersions: 3, courseVersions: 1, questions: 4 });

      const second = await publisher.publish(FIXTURE_DIR);
      expect(second.courses[0]!.lessonsCreated).toEqual([]);
      expect(second.courses[0]!.courseVersion).toBe('unchanged');
      expect(await counts()).toEqual(after1);
    });

    it('retires paths and courses that are no longer in content only when asked, and keeps their rows', async () => {
      await publisher.publish(FIXTURE_DIR);
      // Content that used to exist: a course and a path that are no longer in the content directory.
      await t.prisma.course.create({ data: { slug: 'old-course', status: 'published', ownerName: 'Fred', reviewStatus: 'draft' } });
      await t.prisma.learningPath.create({ data: { slug: 'old-path', title: 'Old', summary: 'Old', outcome: 'Old', status: 'published', ownerName: 'Fred' } });

      const plain = await publisher.publish(FIXTURE_DIR);
      expect(plain.retired).toEqual({ paths: [], courses: [] });
      expect((await t.prisma.course.findUniqueOrThrow({ where: { slug: 'old-course' } })).status).toBe('published');

      const report = await publisher.publish(FIXTURE_DIR, { retireMissing: true });
      expect(report.retired).toEqual({ paths: ['old-path'], courses: ['old-course'] });
      expect((await t.prisma.course.findUniqueOrThrow({ where: { slug: 'old-course' } })).status).toBe('retired');
      expect((await t.prisma.learningPath.findUniqueOrThrow({ where: { slug: 'old-path' } })).status).toBe('retired');
      // content that IS present keeps its own status
      const demo = await t.prisma.course.findUniqueOrThrow({ where: { slug: 'demo-course' } });
      expect(demo.status).not.toBe('retired');
      // idempotent: nothing left to retire
      expect((await publisher.publish(FIXTURE_DIR, { retireMissing: true })).retired).toEqual({ paths: [], courses: [] });
    });

    it('creates a NEW version when a lesson changes and keeps the old one intact', async () => {
      await publisher.publish(FIXTURE_DIR);
      const dir = await copyFixture();
      await editFile(dir, 'courses/demo-course/lessons/lesson-c.md', (s) => s.replace('Body of C', 'Revised body of C'));
      const report = await publisher.publish(dir);
      expect(report.courses[0]!.lessonsCreated).toEqual(['lesson-c']);
      const versions = await t.prisma.lessonVersion.findMany({ where: { lesson: { slug: 'lesson-c' } }, orderBy: { version: 'asc' } });
      expect(versions.map((v) => v.version)).toEqual([1, 2]);
      expect(versions[0]!.bodyHtml).toContain('Body of C');
      expect(versions[1]!.bodyHtml).toContain('Revised body of C');
    });

    it('renders Markdown safely: raw HTML is escaped, callouts and highlighted code are produced', async () => {
      const dir = await copyFixture();
      await editFile(dir, 'courses/demo-course/lessons/lesson-c.md', (s) => `${s}\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n`);
      await publisher.publish(dir);
      const c = await t.prisma.lessonVersion.findFirstOrThrow({ where: { lesson: { slug: 'lesson-c' } } });
      expect(c.bodyHtml).not.toContain('<script>');
      expect(c.bodyHtml).toContain('&lt;script&gt;');
      expect(c.bodyHtml).not.toMatch(/href="javascript/i); // markdown-it refuses the link; it stays inert text
      const a = await t.prisma.lessonVersion.findFirstOrThrow({ where: { lesson: { slug: 'lesson-a' } } });
      expect(a.bodyHtml).toContain('data-callout="definition"');
      expect(a.bodyHtml).toContain('class="shiki');
      expect(a.bodyHtml).toContain('id="what-is-prime"');
    });

    const invalid: [string, string, (s: string) => string, RegExp][] = [
      ['unknown front-matter key', 'courses/demo-course/lessons/lesson-c.md', (s) => s.replace('slug: lesson-c', 'slug: lesson-c\nbogus: 1'), /bogus|Unrecognized/i],
      ['quiz section that is not a heading', 'courses/demo-course/lessons/lesson-b.md', (s) => s.replace('section: lesson-b-heading', 'section: nope'), /nope/],
      ['single_choice without exactly one correct option', 'courses/demo-course/lessons/lesson-b.md', (s) => s.replace('- { text: "Yes", correct: true }', '- { text: "Yes" }'), /exactly 1 correct/],
      ['prerequisite cycle', 'courses/demo-course/lessons/lesson-a.md', (s) => s.replace('requires: []', 'requires: [lesson-c]'), /cycle/],
      ['lesson requiring an unknown lesson', 'courses/demo-course/lessons/lesson-c.md', (s) => s.replace('requires: [lesson-b]', 'requires: [ghost]'), /ghost/],
      ['outcome not covered by the quiz', 'courses/demo-course/lessons/lesson-b.md', (s) => s.replace('  - Know B', '  - Know B\n  - Know B2'), /not checked by any quiz question/],
      ['missing front matter', 'courses/demo-course/lessons/lesson-c.md', () => '# no front matter', /front matter/],
    ];
    it.each(invalid)('rejects %s and writes nothing', async (_name, file, edit, message) => {
      const dir = await copyFixture();
      await editFile(dir, file, edit);
      await expect(publisher.publish(dir)).rejects.toThrow(ContentValidationError);
      await expect(publisher.publish(dir)).rejects.toThrow(message);
      expect(await t.prisma.course.count()).toBe(0);
      expect(await counts()).toEqual({ lessonVersions: 0, courseVersions: 0, questions: 0 });
    });

    it('lesson versions, questions and options are immutable in the database itself', async () => {
      await publisher.publish(FIXTURE_DIR);
      const version = await t.prisma.lessonVersion.findFirstOrThrow();
      await expect(t.prisma.lessonVersion.update({ where: { id: version.id }, data: { bodyHtml: 'tampered' } })).rejects.toThrow(/immutable/);
      await expect(t.prisma.lessonVersion.delete({ where: { id: version.id } })).rejects.toThrow(/immutable/);
      const option = await t.prisma.answerOption.findFirstOrThrow();
      await expect(t.prisma.answerOption.update({ where: { id: option.id }, data: { isCorrect: true } })).rejects.toThrow(/immutable/);
    });

    it('concurrent publishes serialise and do not duplicate versions', async () => {
      await Promise.all([publisher.publish(FIXTURE_DIR), publisher.publish(FIXTURE_DIR), publisher.publish(FIXTURE_DIR)]);
      expect(await counts()).toEqual({ lessonVersions: 3, courseVersions: 1, questions: 4 });
    });
  });

  describe('public catalogue', () => {
    beforeEach(async () => { await publisher.publish(FIXTURE_DIR); });

    it('lists paths and courses (paginated) without authentication', async () => {
      const paths = await get(t.app, '/api/v1/catalogue/paths').expect(200);
      expect(paths.body.items[0]).toMatchObject({ slug: 'demo-path', statusLabel: 'Test fixture', courseCount: 1 });
      expect(paths.body.page).toEqual({ limit: 20, offset: 0, total: 1 });
      const courses = await get(t.app, '/api/v1/catalogue/courses?limit=1').expect(200);
      expect(courses.body.items).toHaveLength(1);
    });

    it('rejects out-of-range pagination', async () => {
      await get(t.app, '/api/v1/catalogue/courses?limit=101').expect(400);
      await get(t.app, '/api/v1/catalogue/courses?limit=0').expect(400);
      await get(t.app, '/api/v1/catalogue/courses?offset=-1').expect(400);
      await get(t.app, '/api/v1/catalogue/courses?limit=abc').expect(400);
    });

    it('course detail has outcomes, prerequisites and syllabus but NEVER bodies, quizzes or answers', async () => {
      const res = await get(t.app, '/api/v1/catalogue/courses/demo-course').expect(200);
      expect(res.body).toMatchObject({ slug: 'demo-course', title: 'Demo course', estimateMinutes: 15 });
      expect(res.body.prerequisites.knowledge).toEqual(['Basic computer literacy']);
      expect(res.body.syllabus[0].lessons.map((l: { slug: string }) => l.slug)).toEqual(['lesson-a', 'lesson-b', 'lesson-c']);
      const text = JSON.stringify(res.body);
      expect(text).not.toMatch(/bodyHtml|isCorrect|explanation|A prime number has exactly/);
    });

    it('path detail lists its courses in order', async () => {
      const res = await get(t.app, '/api/v1/catalogue/paths/demo-path').expect(200);
      expect(res.body.courses.map((c: { slug: string }) => c.slug)).toEqual(['demo-course']);
    });

    it('unknown and unlisted (draft/retired) items are 404', async () => {
      await get(t.app, '/api/v1/catalogue/courses/nope').expect(404);
      await t.prisma.course.updateMany({ data: { status: 'draft' } });
      await get(t.app, '/api/v1/catalogue/courses/demo-course').expect(404);
      expect((await get(t.app, '/api/v1/catalogue/courses')).body.items).toHaveLength(0);
    });
  });
});
