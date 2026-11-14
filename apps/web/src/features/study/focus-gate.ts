/** Pure rules for the focus -> check unlock and for retrying a block-end request. No React, so `node --test` covers them. */

/** The check unlocks when the SERVER says the focus step is done or has at least one completed focus block (session view `recap`). */
export const canCheck = (steps: { focus: boolean }, recap: { focusBlocksCompleted: number } | null): boolean =>
  steps.focus || (recap?.focusBlocksCompleted ?? 0) > 0;

/** Backoff after the nth consecutive failure (1-based): 1s, 2s, 4s ... capped at 30s. */
export const retryDelayMs = (failures: number): number => Math.min(30_000, 1000 * 2 ** Math.max(0, failures - 1));

/** The server answered, and retrying the same request cannot help (block or session gone, or already settled): resync instead. */
export const isSettled = (status: number): boolean => status === 404 || status === 409;
