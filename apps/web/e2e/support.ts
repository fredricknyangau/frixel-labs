import AxeBuilder from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { sql } from "./accounts";

export const creds = () => {
  const email = process.env.E2E_EMAIL; const password = process.env.E2E_PASSWORD;
  if (!email || !password) throw new Error("Set E2E_EMAIL and E2E_PASSWORD to a TEST learner account.");
  return { email, password };
};

export async function signIn(page: Page) {
  // `next dev` floats an indicator (<nextjs-portal>) over the bottom-left corner, on top of the bottom nav. It does not exist in production builds.
  await page.addInitScript(() => { const css = document.createElement("style"); css.textContent = "nextjs-portal{display:none!important}"; document.addEventListener("DOMContentLoaded", () => document.head.append(css)); });
  const { email, password } = creds();
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/learn/);
}

/** WCAG 2 A/AA axe scan; fails on any violation. */
export async function expectNoAxeViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

const CSRF = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
/**
 * Complete every lesson before `slug` in the flagship course, as the signed-in test learner (unlocks the next one).
 * Lessons with a quiz only complete after a passed attempt, so with E2E_DATABASE_URL (a LOCAL throwaway database) the
 * earlier lessons are marked completed directly; without it, only quiz-less lessons can be completed through the API.
 */
export async function completeLessonsBefore(page: Page, slug: string) {
  const map = await (await page.request.get("/api/v1/academy/me/paths/build-with-ai/map")).json() as { courses: { slug: string; lessons: { slug: string }[] }[] };
  const course = map.courses.find((c) => c.slug === "build-with-ai-ship-it-properly")!;
  const before = course.lessons.slice(0, course.lessons.findIndex((l) => l.slug === slug)).map((l) => l.slug);
  if (before.length === 0) return;
  const url = process.env.E2E_DATABASE_URL;
  if (url) {
    if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Refusing to run SQL on a non-local database");
    execFileSync("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-v", `email=${creds().email}`, "-v", `course=${course.slug}`, "-v", `slugs=${before.join(",")}`], {
      input: `INSERT INTO academy.lesson_progress (id, user_id, lesson_id, status, first_viewed_at, last_viewed_at, understood_at, first_completed_at, updated_at)
SELECT gen_random_uuid(), u.id, l.id, 'completed', now(), now(), now(), now(), now()
FROM identity.users u, academy.lessons l JOIN academy.courses c ON c.id = l.course_id
WHERE u.email = :'email' AND c.slug = :'course' AND l.slug = ANY (string_to_array(:'slugs', ','))
ON CONFLICT (user_id, lesson_id) DO UPDATE SET status = 'completed', understood_at = COALESCE(academy.lesson_progress.understood_at, now()),
  first_completed_at = COALESCE(academy.lesson_progress.first_completed_at, now()), updated_at = now();`,
      stdio: ["pipe", "ignore", "inherit"],
    });
    return;
  }
  for (const l of before) {
    const base = `/api/v1/learn/courses/${course.slug}/lessons/${l}/progress`;
    for (const action of ["viewed", "understood"]) await page.request.post(base, { data: { action }, headers: CSRF });
  }
}

/** Make this learner's review items due now. Needs E2E_DATABASE_URL (a LOCAL dev database) and psql; returns false when unavailable. */
export function makeReviewDue(): boolean {
  const url = process.env.E2E_DATABASE_URL; if (!url) return false;
  try {
    execFileSync("psql", [url, "-v", `email=${creds().email}`, "-c", "UPDATE academy.review_items SET due_at = now() - interval '1 minute' WHERE user_id = (SELECT id FROM identity.users WHERE email = :'email')"], { stdio: "ignore" });
    return true;
  } catch { return false; }
}

/**
 * Give a learner `n` completed study sessions, the evidence that opens journey tools (journal at 1, method trial at 3).
 * Needs E2E_DATABASE_URL (a LOCAL or CI database) and psql; returns false when unavailable. SQL goes through stdin so psql
 * interpolates the quoted :'email' variable.
 */
export function completeSessionsFor(email: string, n = 1): boolean {
  const url = process.env.E2E_DATABASE_URL; if (!url) return false;
  try {
    execFileSync("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-v", `email=${email}`, "-v", `n=${Math.max(1, Math.floor(n))}`], {
      input: "INSERT INTO academy.study_sessions (id, user_id, status, started_at, ended_at, plan_done_at, focus_done_at, check_done_at, reflect_done_at) SELECT gen_random_uuid(), u.id, 'completed', now(), now(), now(), now(), now(), now() FROM identity.users u, generate_series(1, :n) WHERE u.email = :'email';\n",
      stdio: ["pipe", "ignore", "pipe"],
    });
    return true;
  } catch { return false; }
}

/** Stop any focus block left running by an earlier run, so a test starts from the plan step. */
export async function cancelOpenBlock(page: Page) {
  const cur = await (await page.request.get("/api/v1/academy/me/blocks/current")).json() as { block: { id: string } | null };
  if (cur.block) await page.request.post(`/api/v1/academy/me/blocks/${cur.block.id}/cancel`, { headers: CSRF });
}

const LOCAL_DB_HOSTS = ["localhost", "127.0.0.1"]; // the developer's Postgres, or the CI job's postgres service (published on 127.0.0.1)

/**
 * Whether a spec that needs `E2E_DATABASE_URL` should skip. Locally a missing URL skips; in CI (`process.env.CI`) it THROWS, so a
 * skipped spec can never pass a CI run. ci.yml must set E2E_DATABASE_URL on the job that runs these specs (the in-job Postgres).
 */
export function needsDatabase(): boolean {
  const missing = !process.env.E2E_DATABASE_URL;
  if (missing && process.env.CI) throw new Error("E2E_DATABASE_URL is not set in CI: this spec must run there, not skip. Set it in ci.yml to the job's Postgres service.");
  return missing;
}

/**
 * Backdate the signed-in learner's open block: it started `startedMinAgo` minutes ago and ends `endsInSec` seconds from now on the
 * SERVER clock. A block under a minute old does not count, so tests that need a completed block age it first. It writes to the
 * database, so it THROWS (never skips) unless E2E_DATABASE_URL points at localhost or 127.0.0.1: the local dev Postgres or the CI
 * job's service container. Specs call `needsDatabase()` first to decide whether to skip.
 */
export function ageOpenBlock(startedMinAgo: number, endsInSec: number): boolean {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("ageOpenBlock needs E2E_DATABASE_URL; call needsDatabase() first so the spec skips locally and fails in CI.");
  const host = new URL(url).hostname;
  if (!LOCAL_DB_HOSTS.includes(host)) throw new Error(`Refusing to change focus blocks on database host "${host}": only localhost or 127.0.0.1 (the local or CI Postgres).`);
  return sql(
    "UPDATE academy.focus_blocks SET started_at = now() - make_interval(mins => :ago), planned_end_at = now() + make_interval(secs => :ends) WHERE user_id = (SELECT id FROM identity.users WHERE email = :'email') AND completed_at IS NULL AND cancelled_at IS NULL;\n",
    { email: creds().email, ago: String(startedMinAgo), ends: String(endsInSec) },
  );
}
