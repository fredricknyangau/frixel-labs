import { LEGACY_PATHS, paths } from "../../../lib/routes.ts";

/** Page titles for the learner app bar. Pure (no React), so it can be unit tested. */
const TITLES: [string, string][] = [
  [LEGACY_PATHS.session, "Start my own session"], [paths.study(), "Today’s session"], [LEGACY_PATHS.plan, "Plan a session"], [paths.review(), "Review"], [paths.map(), "Roadmap"],
  [paths.journal(), "Journal"], [paths.method(), "Method trial"], [paths.welcome(), "Welcome"], [paths.start(), "Start here"],
  [paths.portfolio(), "Portfolio"], [paths.profile(), "Profile"], [paths.guides(), "Guide"], [paths.capstone(), "Capstone"], [paths.progress(), "Progress"],
];

const depth = (path: string) => path.split("/").filter(Boolean).length;

export function titleFor(path: string): string {
  if (path === paths.learn()) return "Dashboard";
  // The course outline is /learn/courses/[course]; the old lesson address is /learn/courses/[course]/[lesson].
  if (path === paths.courses() || path.startsWith(`${paths.courses()}/`)) return depth(path) >= 4 ? "Lesson" : "Course";
  // The merged page: /learn/study/own is the own-session page; /learn/study/[course]/[lesson] is a lesson; /learn/study resolves to one.
  if (path === paths.ownSession() || path.startsWith(`${paths.ownSession()}/`)) return "Own session";
  if (path.startsWith(`${paths.study()}/`) && depth(path) >= 4) return "Lesson";
  return TITLES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? "Academy";
}
