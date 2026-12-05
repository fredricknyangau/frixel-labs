import { describe, expect, it } from 'vitest';
import { classifyContentPath, resolveSafeContentPath } from './content-workspace.service.js';

describe('resolveSafeContentPath', () => {
  const root = '/tmp/fake-repo/content/academy';

  it('accepts valid .md and .yaml paths inside root', () => {
    const ok = resolveSafeContentPath(root, 'courses/build-with-ai-ship-it-properly/lessons/intro.md');
    expect(ok.rel).toBe('courses/build-with-ai-ship-it-properly/lessons/intro.md');
    expect(ok.abs).toBe(`${root}/courses/build-with-ai-ship-it-properly/lessons/intro.md`);
  });

  it('rejects directory traversal, hidden files, and disallowed extensions', () => {
    expect(() => resolveSafeContentPath(root, '../secrets.yaml')).toThrow();
    expect(() => resolveSafeContentPath(root, 'courses/../../.env')).toThrow();
    expect(() => resolveSafeContentPath(root, '.hidden.md')).toThrow();
    expect(() => resolveSafeContentPath(root, 'courses/a/script.ts')).toThrow();
    expect(() => resolveSafeContentPath(root, '')).toThrow();
  });

  it('classifies paths accurately', () => {
    expect(classifyContentPath('courses/ai/lessons/l1.md')).toEqual({ category: 'lesson', course_slug: 'ai' });
    expect(classifyContentPath('courses/ai/course.yaml')).toEqual({ category: 'course', course_slug: 'ai' });
    expect(classifyContentPath('guides/setup.md')).toEqual({ category: 'guide', course_slug: null });
    expect(classifyContentPath('paths/core.yaml')).toEqual({ category: 'path', course_slug: null });
    expect(classifyContentPath('competencies.yaml')).toEqual({ category: 'root', course_slug: null });
  });
});
