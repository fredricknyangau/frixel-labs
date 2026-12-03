import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createLearner, grantAccess, publishContent, sql } from "./accounts";
import { cancelOpenBlock } from "./support";

/**
 * Slice E6-E8: two-question onboarding, four-area navigation, guided session steps, own sessions, the Check step's shared
 * styling in both paper themes, and lessons that unlock in path order. Same stack and rules as learner-e.spec.ts.
 */
const tag = Date.now().toString(36);
const CSRF = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
const hasDb = !!process.env.E2E_DATABASE_URL;
const UID = "(SELECT id FROM identity.users WHERE email = :'email')";
type L = { email: string; password: string; name: string };
const fresh: L = { email: "", password: "", name: `Fresh ${tag}` };
const L: L = { email: "", password: "", name: `Jo ${tag}` };

test.describe.configure({ mode: "serial" });

async function signIn(page: Page, who: L) {
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(who.email);
  await page.getByLabel(/password/i).fill(who.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.waitForLoadState("networkidle");
}
const onboard = (page: Page) => page.request.post("/api/v1/academy/me/onboarding", { data: { experienceLevel: "some_experience", learningGoal: "Build and ship a small API" }, headers: CSRF });
const api = async <T,>(page: Page, path: string) => (await (await page.request.get(`/api/v1${path}`)).json()) as T;

test.beforeAll(async () => {
  publishContent();
  Object.assign(fresh, await createLearner(fresh.name)); grantAccess(fresh.email);
  Object.assign(L, await createLearner(L.name)); grantAccess(L.email);
});

test("onboarding: two questions, each with its reason, no handwriting question; the goal shows on the dashboard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, fresh);
  await page.waitForURL(/\/learn\/welcome/); // a first visit is sent to the welcome questions
  await expect(page.getByRole("group")).toHaveCount(2);
  // Until onboarding is saved there is nothing to wander into: no sidebar, drawer or bottom nav (the app bar and skip link stay).
  await expect(page.locator("#fx-sidebar")).toHaveCount(0);
  await expect(page.getByTestId("bottom-nav")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Skip to content" })).toHaveCount(1);
  await expect(page.getByText("So we can start you at the right place.")).toBeVisible();
  await expect(page.getByText(/So your dashboard keeps that goal in front of you/)).toBeVisible();
  await expect(page.getByText(/handwriting/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Save and open my dashboard" }).click();
  await expect(page.getByText("Please answer the first question.")).toBeVisible();
  await page.getByRole("button", { name: "I have written some code" }).click();
  await page.getByRole("button", { name: "Build and ship a small API" }).click();
  await page.getByRole("button", { name: "Save and open my dashboard" }).click();
  await page.waitForURL(/\/learn$/);
  await expect(page.locator("#fx-sidebar")).toBeVisible();
  await expect(page.getByTestId("learning-goal")).toContainText("Build and ship a small API");
  await expect(page.getByTestId("profile-tip")).toBeVisible();
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByTestId("profile-tip")).toHaveCount(0);
});

test("navigation: four areas on desktop and on a phone; a lesson highlights Path", async ({ page }) => {
  await signIn(page, L); await onboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn");
  const side = page.locator("#fx-sidebar");
  for (const g of ["TODAY", "PATH", "REVIEW", "ME"]) await expect(side.getByRole("heading", { name: g, exact: true })).toBeVisible();
  for (const n of ["Dashboard", "Start my own session", "Roadmap", "Review", "Journal", "Portfolio", "Method trial", "Profile", "Your feedback"]) await expect(side.getByRole("link", { name: n })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const bottom = page.getByTestId("bottom-nav");
  await expect(bottom.getByRole("link")).toHaveCount(3);
  for (const n of ["Today", "Path", "Review"]) await expect(bottom.getByRole("link", { name: new RegExp(n) })).toBeVisible();
  await bottom.getByRole("button", { name: "Me" }).click();
  const sheet = page.getByRole("dialog", { name: "Me" });
  for (const n of ["Journal", "Portfolio", "Method trial", "Profile", "Your feedback"]) await expect(sheet.getByRole("link", { name: n })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.keyboard.press("Escape");

  const map = await api<{ courses: { slug: string; lessons: { slug: string }[] }[] }>(page, "/academy/me/paths/build-with-ai/map");
  const course = map.courses.find((c) => c.lessons.length > 0)!;
  await page.goto(`/learn/courses/${course.slug}`);
  await expect(page.getByTestId("bottom-nav").getByRole("link", { name: /Path/ })).toHaveAttribute("aria-current", "page");
  // A merged lesson page lives under /learn/study (highlighted under Today); Focus renders the paged reader.
  await page.goto(`/learn/study/${course.slug}/${course.lessons[0]!.slug}`);
  await expect(page.getByTestId("bottom-nav").getByRole("link", { name: /Today/ })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Start focus block" }).click();
  // Page 2 shows its own number in the section circle (CSS counters skip hidden sections, so the reader writes data-n).
  await page.getByRole("button", { name: /^Next:/ }).click();
  await expect(page.locator("#lesson-article > h2:not([hidden])").first()).toHaveAttribute("data-n", "2");
  await cancelOpenBlock(page);
  // Journal is a dashboard tab: exactly one item is highlighted, and it is Dashboard (Journal stays reachable under Me).
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn/journal");
  await expect(side.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  await expect(side.getByRole("link", { name: "Journal" })).not.toHaveAttribute("aria-current", "page");
  await expect(side.locator("[aria-current=page]")).toHaveCount(1);
});

test("own session: a custom goal and 37 minutes become the current session and fill the Plan step", async ({ page }) => {
  await signIn(page, L); await onboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn/session/new");
  await page.getByLabel("Goal for this session").fill("Read about indexes");
  await page.getByRole("group", { name: "Planned session length" }).getByRole("button", { name: "Custom" }).click();
  await page.getByLabel("Planned session length, in minutes").fill("37");
  await page.getByRole("button", { name: "Start my session" }).click();
  await page.waitForURL(/\/learn\/study\/own\?run=1/);
  await expect(page.getByLabel("Goal for this session")).toHaveValue("Read about indexes"); // restored from the server
  const list = await api<{ items: { goalText: string; plannedMinutes: number; status: string; lessonId: string | null }[] }>(page, "/academy/me/sessions");
  expect(list.items[0]).toMatchObject({ goalText: "Read about indexes", plannedMinutes: 37, status: "planned", lessonId: null });
});

test("guided steps: future steps are locked, the server refuses to skip, and a reload restores the step", async ({ page }) => {
  test.skip(!hasDb, "needs E2E_DATABASE_URL to age the focus block");
  await signIn(page, L); await onboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn/plan?own=1");
  const steps = page.getByRole("navigation", { name: "Session steps" });
  for (const n of ["Focus", "Check", "Reflect"]) await expect(steps.getByRole("button", { name: new RegExp(n) })).toHaveAttribute("aria-disabled", "true");
  await expect(steps.getByRole("button", { name: /Check/ })).toHaveAccessibleDescription("Finish Plan first");
  await steps.getByRole("button", { name: /Check/ }).click({ force: true }); // aria-disabled: Playwright would otherwise wait for it to become enabled
  await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible(); // still on Plan

  await page.getByRole("button", { name: "Start focus block" }).click(); // no goal yet in own mode, so it asks for one
  await expect(page.getByText("Write a goal for your session first.")).toBeVisible();
  await page.getByLabel("Goal for this session").fill("Practise joins");
  await page.getByRole("button", { name: "Start focus block" }).click();
  await expect(page.getByTestId("chip-time")).toBeVisible();
  await expect(page.getByRole("button", { name: /I.ve finished, check me/ })).toBeDisabled(); // Focus is not done

  const cur = await api<{ block: { sessionId: string } }>(page, "/academy/me/blocks/current");
  const complete = await page.request.post(`/api/v1/academy/me/sessions/${cur.block.sessionId}/complete`, { headers: CSRF });
  expect(complete.status()).toBe(409); // the server will not log a session with steps missing

  await page.reload(); // reload restores the session on the Focus step
  await expect(page.getByRole("heading", { level: 1, name: "Your own session" })).toBeVisible();
  sql(`UPDATE academy.focus_blocks SET started_at = now() - interval '10 minutes', planned_end_at = now() + interval '15 minutes' WHERE user_id = ${UID} AND completed_at IS NULL AND cancelled_at IS NULL;`, { email: L.email });
  await page.reload();
  await page.getByRole("button", { name: /I.m done/ }).click();
  await page.getByRole("button", { name: "Log and finish" }).click(); // finishing early counts as Focus done
  await expect(page.getByRole("button", { name: /I.ve finished, check me/ })).toBeEnabled();
  await page.getByRole("button", { name: /I.ve finished, check me/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check yourself" })).toBeVisible();
  await expect(page.getByText("No check for this session.")).toBeVisible();
});

test("Check yourself shares the Plan and Reflect styling in both paper themes, and passes axe", async ({ page }) => {
  test.skip(!hasDb, "needs E2E_DATABASE_URL to put a session at the Check step");
  await signIn(page, L); await onboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  // A fresh browser context has no remembered session, so build one at the Check step: Plan and Focus done on the server.
  // Each theme gets its own session, because walking Check -> Reflect marks Check done for good.
  const me = await api<{ user: { id: string } }>(page, "/auth/me");
  async function sessionAtCheck() {
    const made = await page.request.post("/api/v1/academy/me/sessions", { data: { goalText: "Practise joins" }, headers: CSRF });
    const session = (await made.json()) as { id: string };
    sql("UPDATE academy.study_sessions SET plan_done_at = now(), focus_done_at = now() WHERE id = :'id';", { id: session.id });
    await page.addInitScript(([key, id]) => window.localStorage.setItem(key!, id!), [`frixel.${me.user.id}.session`, session.id]);
  }
  for (const theme of ["cream", "graph"] as const) {
    await page.request.fetch("/api/v1/academy/me/preferences", { method: "PATCH", data: { paperTheme: theme, plainReading: false }, headers: CSRF });
    await sessionAtCheck();
    await page.goto("/learn/plan?own=1");
    await expect(page.getByRole("heading", { level: 1, name: "Check yourself" })).toBeVisible(); // restored from the server
    const style = (name: string) => page.getByRole("heading", { level: 1, name }).evaluate((e) => { const s = getComputedStyle(e); return `${s.fontFamily}|${s.fontSize}|${s.fontWeight}|${s.color}`; });
    const checkH = await style("Check yourself");
    const btn = () => page.locator("main [data-variant=primary]").first().evaluate((e) => { const s = getComputedStyle(e); return `${s.backgroundColor}|${s.color}|${s.borderRadius}`; });
    const checkBtn = await btn();
    await page.getByRole("button", { name: "Write my journal line" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible();
    expect(await style("Journal"), `${theme}: Reflect heading`).toBe(checkH);
    expect(await btn(), `${theme}: Reflect button`).toBe(checkBtn);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  }
  await page.request.fetch("/api/v1/academy/me/preferences", { method: "PATCH", data: { paperTheme: "cream" }, headers: CSRF });
});

test("lessons unlock in path order: lesson 2 is locked with a link to lesson 1, and progress past a lock keeps access", async ({ page, browser }) => {
  await signIn(page, L); await onboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const map = await api<{ courses: { slug: string; lessons: { slug: string; title: string; state: string }[] }[] }>(page, "/academy/me/paths/build-with-ai/map");
  const course = map.courses.find((c) => c.lessons.length >= 3)!;
  const [one, two, three] = course.lessons;
  const res = await page.request.get(`/api/v1/learn/courses/${course.slug}/lessons/${two!.slug}`);
  expect(res.status()).toBe(403);
  expect((await res.json()).error.code).toBe("lesson_locked");
  await page.goto(`/learn/courses/${course.slug}/${two!.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: "This lesson is locked" })).toBeVisible();
  await expect(page.getByRole("link", { name: one!.title })).toBeVisible();
  const post = await page.request.post(`/api/v1/learn/courses/${course.slug}/lessons/${two!.slug}/progress`, { data: { action: "viewed" }, headers: CSRF });
  expect(post.status()).toBe(403);

  test.skip(!hasDb, "needs E2E_DATABASE_URL to give a learner progress past the lock");
  // The real course authors its own prerequisites; remove them (the test database is throwaway) so only path order is in play.
  sql("DELETE FROM academy.prerequisites WHERE lesson_id IS NOT NULL AND course_id = (SELECT id FROM academy.courses WHERE slug = :'course');", { course: course.slug });
  expect((await page.request.get(`/api/v1/learn/courses/${course.slug}/lessons/${two!.slug}`)).status(), "no progress: still locked by path order").toBe(403);
  const other = await createLearner(`Past ${tag}`); grantAccess(other.email);
  sql(`INSERT INTO academy.lesson_progress (id, user_id, lesson_id, status, first_viewed_at, last_viewed_at, updated_at) SELECT gen_random_uuid(), ${UID}, l.id, 'in_progress', now(), now(), now() FROM academy.lessons l JOIN academy.courses c ON c.id = l.course_id WHERE c.slug = :'course' AND l.slug = :'lesson';`, { email: other.email, course: course.slug, lesson: three!.slug });
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  await signIn(p2, { ...other, name: "" });
  expect((await p2.request.get(`/api/v1/learn/courses/${course.slug}/lessons/${two!.slug}`)).status()).toBe(200);
  await ctx.close();
});
