/**
 * Browser-side calls to the API (same origin through the Next rewrite, ADR-0015).
 * Unsafe methods must carry `X-Frixel-Request: 1`; the browser adds Origin itself.
 */
export type ClientResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; code?: string; message?: string; details?: unknown };

export async function apiSend<T = unknown>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<ClientResult<T>> {
  try {
    const res = await fetch(`/api/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: { "X-Frixel-Request": "1", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const e = (json as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
      return { ok: false, status: res.status, code: e?.code, message: e?.message, details: e?.details };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Check your connection and try again." };
  }
}
