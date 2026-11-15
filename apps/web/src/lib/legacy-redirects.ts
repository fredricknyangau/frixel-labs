/**
 * Old learner URLs and where they now live. Pure, so the proxy and the tests share one definition.
 * Paths here are the INTERNAL paths the proxy sees (path mode and host mode share them); the proxy builds the absolute
 * target from config. The fragment never reaches a server: a 308 keeps the browser's own #hash.
 */
export type LegacyTarget = { path: string; search: string };

const COURSE_LESSON = /^\/learn\/courses\/([^/]+)\/([^/]+)\/?$/;

export function legacyLearnerRedirect(pathname: string, search: string): LegacyTarget | null {
  const p = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (p === "/learn/plan") {
    // `?own=1` was the RUNNING own session; it becomes `?run=1` on the own-session page. The rest of the query is kept.
    const q = new URLSearchParams(search);
    if (q.get("own") === "1") { q.delete("own"); const rest = q.toString(); return { path: "/learn/study/own", search: `?run=1${rest ? `&${rest}` : ""}` }; }
    return { path: "/learn/study", search };
  }
  if (p === "/learn/session/new") return { path: "/learn/study/own", search };
  const m = COURSE_LESSON.exec(p);
  if (m) return { path: `/learn/study/${m[1]}/${m[2]}`, search };
  return null;
}
