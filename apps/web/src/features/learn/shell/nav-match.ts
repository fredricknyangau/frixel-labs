/**
 * Which navigation item a page highlights. Pure (no React), so a test can prove that exactly one item is highlighted per page.
 * The dashboard has three tabs (Today, Progress, Journal), so /learn/journal highlights Dashboard; Journal stays reachable
 * from Me but is never the highlighted item.
 */
import { LEGACY_PATHS, paths } from "../../../lib/routes.ts";

const eq = (...hrefs: string[]) => (p: string) => hrefs.some((h) => p === h || p.startsWith(`${h}/`));
export const NEVER = () => false;

const own = eq(LEGACY_PATHS.session, paths.ownSession());
export const MATCH = {
  dashboard: (p: string) => p === paths.learn() || eq(paths.welcome(), paths.start(), paths.progress(), paths.journal())(p),
  // /learn/study/own is the own-session page and highlights "Start my own session", never "Today's session".
  session: (p: string) => eq(paths.study(), LEGACY_PATHS.plan)(p) && !own(p),
  own,
  roadmap: eq(paths.map(), paths.courses(), paths.guides(), paths.capstone()),
  review: eq(paths.review()),
  portfolio: eq(paths.portfolio()),
  trial: eq(paths.method()),
  profile: eq(paths.profile()),
} as const;

export const GROUP_MATCH = {
  today: (p: string) => MATCH.dashboard(p) || MATCH.session(p) || MATCH.own(p),
  path: MATCH.roadmap,
  review: MATCH.review,
  me: (p: string) => MATCH.portfolio(p) || MATCH.trial(p) || MATCH.profile(p),
} as const;
