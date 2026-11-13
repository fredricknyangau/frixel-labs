/**
 * Browser-side learner data (drafts, remembered study session) lives under `frixel.<userId>.*` so one person's
 * unsaved text can never be shown to the next person on the same browser. Every access is wrapped: private windows
 * and blocked storage must not break the page.
 */
const OWNED = /^frixel\.([0-9a-fA-F-]{36})\./;

export const draftStorageKey = (userId: string, key: string) => `frixel.${userId}.draft.${key}`;
export const sessionStorageKey = (userId: string) => `frixel.${userId}.session`;

/** Remove every `frixel.*` localStorage key and all of sessionStorage. Called on sign-out and before signing in as someone else. */
export function clearLearnerLocalData(): void {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("frixel.")) doomed.push(k);
    }
    doomed.forEach((k) => window.localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
  try { window.sessionStorage.clear(); } catch { /* storage unavailable */ }
}

/** After sign-in: if any stored data belongs to a different user, clear everything. */
export function clearIfOtherUserData(currentUserId: string): void {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const owner = OWNED.exec(window.localStorage.key(i) ?? "")?.[1];
      if (owner && owner !== currentUserId) return clearLearnerLocalData();
    }
  } catch { /* storage unavailable */ }
}
