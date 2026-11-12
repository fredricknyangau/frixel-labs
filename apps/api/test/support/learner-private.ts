import { expect } from 'vitest';

/**
 * ADR-0017: no staff endpoint may return journal entries, study sessions, focus blocks,
 * lesson notes, preferences, method trials or reflection responses. Applied to EVERY
 * admin route response: scans every key at every depth.
 */
const FORBIDDEN_KEY = /journal|study_?sessions?|focus_?blocks?|notes?\b|lesson_?notes?|preferences?|method_?trials?|reflections?/i;

export function assertNoLearnerPrivateData(body: unknown, where = 'response'): void {
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}[${i}]`));
    if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        expect(FORBIDDEN_KEY.test(key), `${where}: forbidden learner-private key "${path}.${key}" (ADR-0017)`).toBe(false);
        walk(inner, `${path}.${key}`);
      }
    }
  };
  walk(body, '$');
}
