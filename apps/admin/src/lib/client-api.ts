/**
 * Browser-side calls to the API (same origin through the Next rewrite, ADR-0015).
 * Unsafe methods must carry `X-Frixel-Request: 1`; the browser adds Origin itself.
 */
export type ClientResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; code?: string; message?: string };

export async function apiSend<T = unknown>(method: "POST" | "PUT", path: string, body?: unknown): Promise<ClientResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: { "X-Frixel-Request": "1", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const e = (json as { error?: { code?: string; message?: string } } | null)?.error;
      return { ok: false, status: res.status, code: e?.code, message: e?.message };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Check your connection and try again." };
  }
}

/** Level-3 actions: verify a fresh authenticator code (step-up, ADR-0019), then run the action. */
export async function withStepUp<T>(code: string, run: () => Promise<ClientResult<T>>): Promise<ClientResult<T>> {
  const step = await apiSend("POST", "/auth/mfa/step-up", { code });
  if (!step.ok) {
    return { ok: false, status: step.status, code: step.code, message: step.status === 429 ? "Too many attempts. Wait a moment and try again." : (step.message ?? "That code is not valid.") };
  }
  return run();
}

/** Same-origin GET for small client-side lookups (for example the learner picker). */
export async function apiFetch<T>(path: string): Promise<ClientResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, { credentials: "same-origin", cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const e = (json as { error?: { code?: string; message?: string } } | null)?.error;
      return { ok: false, status: res.status, code: e?.code, message: e?.message };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Check your connection and try again." };
  }
}
