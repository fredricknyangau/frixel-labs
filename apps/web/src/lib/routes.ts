/**
 * SINGLE SOURCE for learner route shapes. Every learner link, push and redirect target is built here, on top of
 * `academyHref` (config/hosts), which is the ONE place that adds the host or the path-mode prefix. Never prefix twice.
 *
 * Canonical lesson address: /learn/study/:course/:lesson (the merged lesson page). `/learn/study` resolves to the next
 * lesson. `/learn/study/own` is the own-session page, so "own" is a reserved course slug (enforced on content publish).
 * API paths (apiGet/apiSend) are NOT routes and never come from here.
 */
import { hosts, type Hosts } from "../config/hosts.ts";

/** Course slug that would collide with `/learn/study/own`. Content publish validation rejects it. */
export const RESERVED_COURSE_SLUGS: readonly string[] = ["own"];

export function createRoutes(h: Pick<Hosts, "academyHref">) {
  const seg = encodeURIComponent;
  const href = (path: string) => h.academyHref(path);
  return {
    learnHref: () => href("/learn"),
    /** Resolver: sends the learner to the next lesson (or says there is nothing to study). */
    studyHref: () => href("/learn/study"),
    /** A lesson's merged page. `section` is a #fragment (a heading id or a page anchor such as "quiz"). */
    lessonHref: (course: string, lesson: string, section?: string) => {
      if (RESERVED_COURSE_SLUGS.includes(course)) throw new Error(`"${course}" is a reserved course slug`);
      return href(`/learn/study/${seg(course)}/${seg(lesson)}${section ? `#${seg(section)}` : ""}`);
    },
    ownSessionHref: () => href("/learn/study/own"),
    courseHref: (course: string) => href(`/learn/courses/${seg(course)}`),
    mapHref: () => href("/learn/map"),
    capstoneHref: (slug?: string) => href(slug ? `/learn/capstone/${seg(slug)}` : "/learn/capstone"),
    reviewHref: () => href("/learn/review"),
    journalHref: () => href("/learn/journal"),
    portfolioHref: () => href("/learn/portfolio"),
    methodHref: () => href("/learn/method"),
    progressHref: () => href("/learn/progress"),
    profileHref: (section?: string) => href(`/learn/profile${section ? `#${seg(section)}` : ""}`),
    welcomeHref: () => href("/learn/welcome"),
    startHref: () => href("/learn/start"),
    guideHref: (slug: string) => href(`/learn/guides/${seg(slug)}`),
  };
}

export const routes = createRoutes(hosts);
export type Routes = ReturnType<typeof createRoutes>;
