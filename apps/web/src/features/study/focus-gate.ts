/**
 * Pure rules for ending a focus block and for what the session screen does about it. No React, so `node --test` covers them.
 * The unlock itself is NOT decided here: the server's session view carries `unlocked.focus` (one domain rule behind it and
 * behind `completeStep`), and the screen only follows it.
 */

/** Backoff after the nth consecutive failure (1-based): 1s, 2s, 4s ... capped at 30s. */
export const retryDelayMs = (failures: number): number => Math.min(30_000, 1000 * 2 ** Math.max(0, failures - 1));

/** After this many failed attempts in a row the timer stops retrying on its own and waits for "Try again". */
export const MAX_AUTO_RETRIES = 6;
export const autoRetryAllowed = (failures: number): boolean => failures < MAX_AUTO_RETRIES;

/** The server answered, and retrying the same request cannot help (block or session gone, or already settled): resync instead. */
export const isSettled = (status: number): boolean => status === 404 || status === 409;

/** The message under the timer after a failed end: the server's or the network's own words, then what happens next. */
export const endErrorMessage = (apiMessage: string | undefined, failures: number): string =>
  `${apiMessage ?? "Could not save the end of your block."} ${autoRetryAllowed(failures) ? "We will try again shortly." : "Press Try again."}`;

export type EndedBlock = { sessionId: string; kind: "focus" | "break"; outcome: "completed" | "cancelled" | "unknown" };

/**
 * Should the session on screen re-read itself from the server after a block ended? Only for a focus block of THIS session that
 * was not cancelled. `unknown` is a 404/409 answer (the block was already ended elsewhere, maybe by another tab or device), where
 * the server's current view is the only truth. A block of another session never touches this screen's state.
 */
export const shouldResync = (ended: EndedBlock | null, sessionId: string | null): boolean =>
  !!ended && !!sessionId && ended.kind === "focus" && ended.outcome !== "cancelled" && ended.sessionId === sessionId;
