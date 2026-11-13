import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-0017: no staff surface reads learner-private study data (journals, study sessions, focus blocks, notes,
 * preferences, method trials, reflections). This scans the code that serves the admin API for those tables
 * and models. It is a tripwire, not a proof: the e2e walk checks the responses as well.
 */
const PRIVATE = /study_?sessions?|focus_?blocks?|journal_?entr|lesson_?notes?|learner_?preferences?|method_?trials?|reflection_?responses?|session\.service|journal\.service|notes\.service|preferences\.service|method\.service/i;

const here = new URL('.', import.meta.url).pathname;
const modules = join(here, '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    return p.endsWith('.ts') && !p.endsWith('.spec.ts') ? [p] : [];
  });
}

describe('ADR-0017 source scan', () => {
  const files = [...sources(here), join(modules, 'academy/services/pilot-metrics.service.ts'), join(modules, 'academy/services/learner-admin.service.ts'), join(modules, 'academy/services/capstone-admin.service.ts'), join(modules, 'academy/services/insights.service.ts'), join(modules, 'academy/services/catalogue-admin.service.ts'), join(modules, 'academy/services/feedback-admin.service.ts'), join(modules, 'academy/services/portfolio-admin.service.ts'), join(modules, 'platform/services/messages-admin.service.ts'), join(modules, 'platform/services/outbox.service.ts'), join(modules, 'site/services/leads.service.ts')];

  it('scans a non-trivial set of files', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map((f) => [f.slice(modules.length + 1), f] as const))('%s names no learner-private study data', (_name, file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(PRIVATE);
  });

  it('admin controllers import Academy only through its public index', () => {
    for (const file of sources(join(here, 'controllers'))) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/academy\/(services|repositories)\//);
    }
  });
});
