/**
 * SINGLE SOURCE for learner route shapes. Every learner link, push and redirect target is built here, on top of
 * `academyHref` (config/hosts), which is the ONE place that adds the host or the path-mode prefix. Never prefix twice.
 *
 * Two forms of every route: `paths.*` is the host-less path (for `?next=`, redirects inside the app and the proxy) and the
 * `*Href` functions are what a link uses (`academyHref(path)`: absolute in host mode, the path itself in path mode).
 *
 * Canonical lesson address: /learn/study/:course/:lesson (the merged lesson page). `/learn/study` resolves to the next
 * lesson. `/learn/study/own` is the own-session page, so "own" is a reserved course slug (enforced on content publish).
 * API paths (apiGet/apiSend) are NOT routes: see lib/api-paths.ts.
 */
import { hosts, type Hosts } from "../config/hosts.ts";

/** Course slug that would collide with `/learn/study/own`. Content publish validation rejects it. */
export const RESERVED_COURSE_SLUGS: readonly string[] = ["own"];

const seg = encodeURIComponent;

/** Host-less paths. */
export const paths = {
  learn: () => "/learn",
  /** Resolver: sends the learner to the next lesson (or says there is nothing to study). */
  study: () => "/learn/study",
  /** A lesson's merged page. `section` is a #fragment (a heading id or a page anchor such as "quiz"). */
  lesson: (course: string, lesson: string, section?: string) => {
    if (RESERVED_COURSE_SLUGS.includes(course)) throw new Error(`"${course}" is a reserved course slug`);
    return `/learn/study/${seg(course)}/${seg(lesson)}${section ? `#${seg(section)}` : ""}`;
  },
  /** A completed lesson opened as a new session ("Study again"). */
  lessonAgain: (course: string, lesson: string) => `${paths.lesson(course, lesson)}?again=1`,
  /** The own-session page: the start form, or with `run` the running own session. */
  ownSession: (run?: boolean) => `/learn/study/own${run ? "?run=1" : ""}`,
  /** The course outline pages live under this prefix. */
  courses: () => "/learn/courses",
  course: (course: string) => `/learn/courses/${seg(course)}`,
  map: () => "/learn/map",
  capstone: (slug?: string) => (slug ? `/learn/capstone/${seg(slug)}` : "/learn/capstone"),
  review: () => "/learn/review",
  journal: () => "/learn/journal",
  portfolio: () => "/learn/portfolio",
  method: () => "/learn/method",
  progress: () => "/learn/progress",
  profile: (section?: string) => `/learn/profile${section ? `#${seg(section)}` : ""}`,
  welcome: () => "/learn/welcome",
  start: () => "/learn/start",
  guides: () => "/learn/guides",
  guide: (slug: string, section?: string) => `/learn/guides/${seg(slug)}${section ? `#${seg(section)}` : ""}`,
} as const;

/** Old learner addresses, kept only so nav matchers and titles still recognise them while redirects forward them. */
export const LEGACY_PATHS = { plan: "/learn/plan", session: "/learn/session", courses: "/learn/courses" } as const;

export function createRoutes(h: Pick<Hosts, "academyHref">) {
  const href = (path: string) => h.academyHref(path);
  return {
    learnHref: () => href(paths.learn()),
    studyHref: () => href(paths.study()),
    lessonHref: (course: string, lesson: string, section?: string) => href(paths.lesson(course, lesson, section)),
    lessonAgainHref: (course: string, lesson: string) => href(paths.lessonAgain(course, lesson)),
    ownSessionHref: (run?: boolean) => href(paths.ownSession(run)),
    courseHref: (course: string) => href(paths.course(course)),
    mapHref: () => href(paths.map()),
    capstoneHref: (slug?: string) => href(paths.capstone(slug)),
    reviewHref: () => href(paths.review()),
    journalHref: () => href(paths.journal()),
    portfolioHref: () => href(paths.portfolio()),
    methodHref: () => href(paths.method()),
    progressHref: () => href(paths.progress()),
    profileHref: (section?: string) => href(paths.profile(section)),
    welcomeHref: () => href(paths.welcome()),
    startHref: () => href(paths.start()),
    guideHref: (slug: string, section?: string) => href(paths.guide(slug, section)),
  };
}

export const routes = createRoutes(hosts);
export type Routes = ReturnType<typeof createRoutes>;
