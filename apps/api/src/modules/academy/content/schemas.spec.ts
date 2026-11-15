import { describe, expect, it } from 'vitest';
import { RESERVED_COURSE_SLUGS, courseSchema } from './schemas.js';

describe('course slug validation', () => {
  const slugIssues = (slug: string) => courseSchema.safeParse({ slug }).error?.issues.filter((i) => i.path[0] === 'slug').map((i) => i.message) ?? [];

  it('reserves "own" (it is the own-session route /learn/study/own)', () => {
    expect(RESERVED_COURSE_SLUGS).toContain('own');
    expect(slugIssues('own').join(' ')).toMatch(/reserved/);
  });
  it('accepts "own-session" and ordinary kebab-case slugs (no slug issue)', () => {
    expect(slugIssues('own-session')).toEqual([]);
    expect(slugIssues('build-with-ai-ship-it-properly')).toEqual([]);
  });
  it('still rejects a non-kebab slug', () => {
    expect(slugIssues('Own')).not.toEqual([]);
  });
});
