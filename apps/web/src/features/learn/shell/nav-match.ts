/**
 * Which navigation item a page highlights. Pure (no React), so a test can prove that exactly one item is highlighted per page.
 * The dashboard has three tabs (Today, Progress, Journal), so /learn/journal highlights Dashboard; Journal stays reachable
 * from Me but is never the highlighted item.
 */
const eq = (...hrefs: string[]) => (p: string) => hrefs.some((h) => p === h || p.startsWith(`${h}/`));
export const NEVER = () => false;

export const MATCH = {
  dashboard: (p: string) => p === "/learn" || eq("/learn/welcome", "/learn/start", "/learn/progress", "/learn/journal")(p),
  session: eq("/learn/study", "/learn/plan"),
  own: eq("/learn/session"),
  roadmap: eq("/learn/map", "/learn/courses", "/learn/guides", "/learn/capstone"),
  review: eq("/learn/review"),
  portfolio: eq("/learn/portfolio"),
  trial: eq("/learn/method"),
  profile: eq("/learn/profile"),
} as const;

export const GROUP_MATCH = {
  today: (p: string) => MATCH.dashboard(p) || MATCH.session(p) || MATCH.own(p),
  path: MATCH.roadmap,
  review: MATCH.review,
  me: (p: string) => MATCH.portfolio(p) || MATCH.trial(p) || MATCH.profile(p),
} as const;
