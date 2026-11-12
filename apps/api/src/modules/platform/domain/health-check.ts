export type HealthState = 'up' | 'down' | 'not_configured';

export interface HealthResult {
  state: HealthState;
  httpStatus: number | null;
  latencyMs: number | null;
  /** Short, safe reason (never a response body or a stack trace). */
  reason: string | null;
}

export const HEALTH_TIMEOUT_MS = 3000;

/**
 * GET a health URL. The URL comes from operator configuration, never from a request. Redirects are NOT
 * followed (a health endpoint that redirects is reported as down), the body is never read or returned,
 * and every failure becomes a short generic reason.
 */
export async function checkHealth(url: string | undefined, timeoutMs = HEALTH_TIMEOUT_MS): Promise<HealthResult> {
  if (!url) return { state: 'not_configured', httpStatus: null, latencyMs: null, reason: null };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { state: 'not_configured', httpStatus: null, latencyMs: null, reason: 'invalid URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { state: 'not_configured', httpStatus: null, latencyMs: null, reason: 'unsupported protocol' };
  }
  const started = performance.now();
  try {
    const res = await fetch(parsed, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } });
    await res.body?.cancel();
    const latencyMs = Math.round(performance.now() - started);
    const up = res.status >= 200 && res.status < 300;
    return { state: up ? 'up' : 'down', httpStatus: res.status, latencyMs, reason: up ? null : `HTTP ${res.status}` };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return { state: 'down', httpStatus: null, latencyMs: null, reason: timedOut ? 'timed out' : 'unreachable' };
  }
}
