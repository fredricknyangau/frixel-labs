import { expect } from 'vitest';

/**
 * ADR-0017: no staff endpoint may return journal entries, study sessions, focus blocks,
 * lesson notes, preferences, method trials or reflection responses. Applied to EVERY
 * admin route response: scans every key at every depth.
 */
const FORBIDDEN_KEY = /journal|study_?sessions?|focus_?blocks?|notes?\b|lesson_?notes?|preferences?|method_?trials?|reflections?/i;

/**
 * ADR-0024 (learner profile and study windows). Exact key names, matched whole so an unrelated key such as `relocation`
 * is not caught. `weekday` and `start_minute` are the study-window columns.
 */
const FORBIDDEN_EXACT_KEY = /^(bio|learning_goal|situation|location|github_url|linkedin_url|website_url|time_zone|study_windows?|weekday|start_minute)$/;

/**
 * Key paths (array indexes written as []) that look like private keys by name but are not learner-private data:
 * `staff_note` is a note an ADMIN wrote on a feedback item (ADR-0022) or a website lead (ADR-0023), and `notes` on the outcomes preview is the public
 * outcomes page's own disclaimer list. Each entry is exact; nothing is allowed by pattern.
 */
export const ALLOWED_KEY_PATHS = new Set(['$.items[].staff_note', '$.lead.staff_note', '$.notes']);

export function assertNoLearnerPrivateData(body: unknown, where = 'response'): void {
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
    if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        const normalised = `${path}.${key}`.replace(/\[\d+\]/g, '[]');
        if (ALLOWED_KEY_PATHS.has(normalised)) continue;
        expect(FORBIDDEN_EXACT_KEY.test(key), `${where}: forbidden learner-profile key "${path}.${key}" (ADR-0024)`).toBe(false);
        expect(FORBIDDEN_KEY.test(key), `${where}: forbidden learner-private key "${path}.${key}" (ADR-0017)`).toBe(false);
        walk(inner, `${path}.${key}`);
      }
    }
  };
  walk(body, '$');
}
