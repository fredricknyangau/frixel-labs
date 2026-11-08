import "server-only";
import { cookies } from "next/headers";

/**
 * Server-side calls to the NestJS API (ADR-0015). Uses the INTERNAL URL and forwards the
 * staff member's session cookie. Never imported by client components.
 */
const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code?: string };

export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  const cookie = (await cookies()).toString();
  try {
    const res = await fetch(`${base}/api/v1${path}`, { headers: cookie ? { cookie } : {}, cache: "no-store" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return { ok: false, status: res.status, code: body?.error?.code };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0 }; // API unreachable
  }
}
