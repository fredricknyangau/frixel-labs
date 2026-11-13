"use client";
import { apiSend } from "@/lib/client-api";
import { sessionStorageKey } from "@/lib/local-data";

/** Browser GET helper (the shared client-api only sends unsafe methods). */
export async function apiRead<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  try {
    const res = await fetch(`/api/v1${path}`, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: (await res.json()) as T };
  } catch { return { ok: false, status: 0 }; }
}

const LEGACY_KEY = "frixel.session"; // pre-scoping key: never read, deleted on first read
export function rememberedSession(userId: string): string | null {
  try { window.localStorage.removeItem(LEGACY_KEY); return window.localStorage.getItem(sessionStorageKey(userId)); } catch { return null; }
}
export function rememberSession(userId: string, id: string | null) {
  try { if (id) window.localStorage.setItem(sessionStorageKey(userId), id); else window.localStorage.removeItem(sessionStorageKey(userId)); } catch { /* ignore */ }
}

/** The learner's open session, creating a bare one if none exists (every step is optional). */
export async function ensureSession(userId: string, lessonId?: string): Promise<string | null> {
  const remembered = rememberedSession(userId);
  if (remembered) {
    const r = await apiRead<{ status: string }>(`/academy/me/sessions/${remembered}`);
    if (r.ok && (r.data.status === "planned" || r.data.status === "active")) return remembered;
  }
  const created = await apiSend<{ id: string }>("POST", "/academy/me/sessions", lessonId ? { lessonId } : {});
  if (!created.ok) return null;
  rememberSession(userId, created.data.id);
  return created.data.id;
}
export { apiSend };
