/** Pure rules for publish runs (ADR-0022). No Nest, no Prisma. */

export interface PublishSummary {
  courses_created: number;
  courses_unchanged: number;
  lessons_created: number;
  lessons_unchanged: number;
  paths: number;
  guides: number;
}

export interface ReportLike {
  courses: { courseVersion: 'created' | 'unchanged'; lessonsCreated: string[]; lessonsUnchanged: string[] }[];
  paths: string[];
  guides: string[];
}

export function summarise(report: ReportLike): PublishSummary {
  return {
    courses_created: report.courses.filter((c) => c.courseVersion === 'created').length,
    courses_unchanged: report.courses.filter((c) => c.courseVersion === 'unchanged').length,
    lessons_created: report.courses.reduce((n, c) => n + c.lessonsCreated.length, 0),
    lessons_unchanged: report.courses.reduce((n, c) => n + c.lessonsUnchanged.length, 0),
    paths: report.paths.length,
    guides: report.guides.length,
  };
}

export const MAX_ERROR_CHARS = 2000;

/**
 * An error message safe to store and show: no stack trace (first block only, stack lines dropped), connection strings
 * and anything that looks like a credential replaced, capped at 2000 characters (the column CHECK).
 */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lines = raw.split('\n').filter((l) => !/^\s+at\s/.test(l));
  const text = lines
    .join('\n')
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s'"]+/gi, '[url removed]')
    .replace(/\b(password|token|secret|apikey|api_key)\b\s*[=:]\s*\S+/gi, '$1=[removed]')
    .trim();
  const out = text || 'Unknown error';
  return out.length > MAX_ERROR_CHARS ? `${out.slice(0, MAX_ERROR_CHARS - 1)}…` : out;
}

/** CI provides these; the CLI falls back to the operator's OS user name. */
export function triggerFromEnv(env: Record<string, string | undefined>): { trigger: 'ci' | 'cli'; actor: string } {
  if (env.GITHUB_ACTIONS === 'true') {
    const run = (env.GITHUB_RUN_ID ?? '').replace(/[^0-9]/g, '');
    return { trigger: 'ci', actor: `ci:github-actions${run ? ` run ${run}` : ''}` };
  }
  const user = (env.USER ?? 'unknown').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40) || 'unknown';
  return { trigger: 'cli', actor: `cli:${user}` };
}

export const STALE_RUNNING_MINUTES = 15;
