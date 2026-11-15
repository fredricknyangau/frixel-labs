/** Page titles for the learner app bar. Pure (no React), so it can be unit tested. */
const TITLES: [string, string][] = [
  ["/learn/session", "Start my own session"], ["/learn/study", "Today’s session"], ["/learn/plan", "Plan a session"], ["/learn/review", "Review"], ["/learn/map", "Roadmap"],
  ["/learn/journal", "Journal"], ["/learn/method", "Method trial"], ["/learn/welcome", "Welcome"], ["/learn/start", "Start here"],
  ["/learn/portfolio", "Portfolio"], ["/learn/profile", "Profile"], ["/learn/guides", "Guide"], ["/learn/capstone", "Capstone"], ["/learn/progress", "Progress"],
];

export function titleFor(path: string): string {
  if (path === "/learn") return "Dashboard";
  // /learn/courses/[course] is the course outline; /learn/courses/[course]/[lesson] is a lesson.
  if (path === "/learn/courses" || path.startsWith("/learn/courses/")) return path.split("/").filter(Boolean).length >= 4 ? "Lesson" : "Course";
  // The merged page: /learn/study/own is the own-session page; /learn/study/[course]/[lesson] is a lesson; /learn/study resolves to one.
  if (path === "/learn/study/own" || path.startsWith("/learn/study/own/")) return "Own session";
  if (path.startsWith("/learn/study/") && path.split("/").filter(Boolean).length >= 4) return "Lesson";
  return TITLES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? "Academy";
}
