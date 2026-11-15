import "server-only";
import { permanentRedirect } from "next/navigation";
import { legacyLearnerRedirect } from "./legacy-redirects";

/**
 * The old learner addresses (plan, session/new, courses/:c/:l) answer with a 308 to their new home, keeping the query string
 * (the browser keeps the #fragment itself). Used by the three old pages; the pure map is in legacy-redirects.ts.
 */
export function redirectLegacy(pathname: string, searchParams: Record<string, string | string[] | undefined>): never {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, x);
  const search = q.size ? `?${q.toString()}` : "";
  const to = legacyLearnerRedirect(pathname, search);
  if (!to) throw new Error(`no legacy redirect for ${pathname}`);
  permanentRedirect(`${to.path}${to.search}`);
}
