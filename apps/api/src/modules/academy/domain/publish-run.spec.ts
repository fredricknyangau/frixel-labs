import { describe, expect, it } from 'vitest';
import { MAX_ERROR_CHARS, safeErrorMessage, summarise, triggerFromEnv } from './publish-run.js';

describe('publish run rules (ADR-0022)', () => {
  it('summarises a report', () => {
    expect(
      summarise({
        courses: [
          { courseVersion: 'created', lessonsCreated: ['a', 'b'], lessonsUnchanged: ['c'] },
          { courseVersion: 'unchanged', lessonsCreated: [], lessonsUnchanged: ['d'] },
        ],
        paths: ['p'],
        guides: ['g1', 'g2'],
      }),
    ).toEqual({ courses_created: 1, courses_unchanged: 1, lessons_created: 2, lessons_unchanged: 2, paths: 1, guides: 2 });
  });

  it('trigger is ci only under GitHub Actions, and the actor carries no secrets', () => {
    expect(triggerFromEnv({ GITHUB_ACTIONS: 'true', GITHUB_RUN_ID: '123456' })).toEqual({ trigger: 'ci', actor: 'ci:github-actions run 123456' });
    expect(triggerFromEnv({ GITHUB_ACTIONS: 'true' })).toEqual({ trigger: 'ci', actor: 'ci:github-actions' });
    expect(triggerFromEnv({ USER: 'fred' })).toEqual({ trigger: 'cli', actor: 'cli:fred' });
    expect(triggerFromEnv({ USER: 'a b;rm -rf' }).actor).toBe('cli:abrm-rf');
    expect(triggerFromEnv({}).actor).toBe('cli:unknown');
  });

  it('error messages drop stack frames, URLs and credentials and are capped', () => {
    const err = new Error('connect failed postgresql://user:pw@host/db password=hunter2\n    at Object.<anonymous> (/x/y.js:1:1)\nsecond line');
    const msg = safeErrorMessage(err);
    expect(msg).not.toMatch(/user:pw|hunter2|\bat Object/);
    expect(msg).toContain('second line');
    expect(safeErrorMessage('x'.repeat(5000)).length).toBe(MAX_ERROR_CHARS);
    expect(safeErrorMessage(new Error(''))).toBe('Unknown error');
  });
});
