import "server-only";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { apiGet, type ApiResult } from "@/lib/api";

/**
 * Turn an API result into data or a navigation:
 *  401 => sign in (carrying a same-site ?next=), 404/409 handled by callers or notFound, other => throws to error boundary.
 */
export function unwrap<T>(res: ApiResult<T>, nextPath: string, opts: { conflict?: "return" } = {}): T | { conflict: ApiResult<T> } {
  if (res.ok) return res.data;
  if (res.status === 401) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (res.status === 404) notFound();
  if (res.status === 409 && opts.conflict === "return") return { conflict: res };
  throw new Error(`API request failed (${res.status}${res.code ? `, ${res.code}` : ""})`);
}

export { apiGet };
