import AxeBuilder from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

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
/** Complete every lesson before `slug` in the pilot course through the API, as the signed-in test learner (unlocks the next one). */
export async function completeLessonsBefore(page: Page, slug: string) {
  const map = await (await page.request.get("/api/v1/academy/me/paths/prompt-engineering/map")).json() as { courses: { slug: string; lessons: { slug: string }[] }[] };
  const course = map.courses.find((c) => c.slug === "prompt-engineering-pilot")!;
  for (const l of course.lessons) {
    if (l.slug === slug) return;
    const base = `/api/v1/learn/courses/${course.slug}/lessons/${l.slug}/progress`;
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

/** Stop any focus block left running by an earlier run, so a test starts from the plan step. */
export async function cancelOpenBlock(page: Page) {
  const cur = await (await page.request.get("/api/v1/academy/me/blocks/current")).json() as { block: { id: string } | null };
  if (cur.block) await page.request.post(`/api/v1/academy/me/blocks/${cur.block.id}/cancel`, { headers: CSRF });
}
