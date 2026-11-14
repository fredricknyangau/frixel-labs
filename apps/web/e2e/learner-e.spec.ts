import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createLearner, grantAccess, publishContent, seedCapstone, sql } from "./accounts";

/**
 * Slice E (profile, study time, portfolio sharing, UI consistency). Needs the stack the CI web-e2e job starts, the
 * repository content published, and E2E_DATABASE_URL (a LOCAL database) for the few states only staff can create.
 */
const tag = Date.now().toString(36);
const L = { name: `Lena ${tag}`, email: "", password: "" };
const CSRF = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
const hasDb = !!process.env.E2E_DATABASE_URL;
const UID = "(SELECT id FROM identity.users WHERE email = :'email')";

test.describe.configure({ mode: "serial" });

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(L.email);
  await page.getByLabel(/password/i).fill(L.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.waitForLoadState("networkidle");
}
const at = (page: Page, w: number, h = 900) => page.setViewportSize({ width: w, height: h });

test.beforeAll(async () => {
  publishContent(); seedCapstone();
  const a = await createLearner(L.name);
  Object.assign(L, a);
  grantAccess(L.email);
});

test.beforeEach(async ({ page }) => {
  await signIn(page);
  // Onboarding is done through the API so every page opens (the onboarding UI has its own coverage).
  await page.request.post("/api/v1/academy/me/onboarding", { data: { plainReading: false, focusMinutes: 25, weeklySessionTarget: 3, experienceLevel: "some_experience" }, headers: CSRF });
});

test("profile: save about you and preferences (custom lengths, no target, zone), reload keeps them", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();
  const about = page.locator("#about");
  await about.getByLabel("About you").fill("I build small APIs.");
  await about.getByLabel("Location").fill("Nakuru, Kenya");
  await about.getByLabel("GitHub").fill("http://not-https.example");
  await about.getByRole("button", { name: "Save about you" }).click();
  await expect(about.getByText("Check the fields marked above.")).toBeVisible();
  await expect(about.getByText("must be an https:// link")).toBeVisible(); // inline error from the 400 field list
  await about.getByLabel("GitHub").fill("https://github.com/example");
  await about.getByRole("button", { name: "Save about you" }).click();
  await expect(about.getByText("Saved.", { exact: true })).toBeVisible();

  const prefs = page.locator("#preferences");
  await prefs.getByRole("group", { name: "Focus block length" }).getByRole("button", { name: "Custom" }).click();
  await prefs.getByLabel("Focus block length, in minutes").fill("37");
  await prefs.getByRole("button", { name: "No target" }).click();
  await prefs.getByRole("button", { name: "Save preferences" }).click();
  await expect(prefs.getByText(/^Saved\./)).toBeVisible();

  await page.reload();
  await expect(page.locator("#about").getByLabel("About you")).toHaveValue("I build small APIs.");
  await expect(page.locator("#about").getByLabel("GitHub")).toHaveValue("https://github.com/example");
  await expect(page.locator("#preferences").getByLabel("Focus block length, in minutes")).toHaveValue("37");
  await expect(page.locator("#preferences").getByRole("button", { name: "No target" })).toHaveAttribute("aria-pressed", "true");
});

test("profile: an out-of-range custom length blocks saving and says why", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/profile");
  const prefs = page.locator("#preferences");
  await prefs.getByRole("group", { name: "Focus block length" }).getByRole("button", { name: "Custom" }).click();
  await prefs.getByLabel("Focus block length, in minutes").fill("121");
  await expect(prefs.getByText("Enter a whole number from 5 to 120.")).toBeVisible();
  await prefs.getByRole("button", { name: "Save preferences" }).click();
  await expect(prefs.getByText("Check the lengths and target you entered.")).toBeVisible();
});

test("study times: add, overlap error, fix, save, reload; the dashboard shows the next window", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/profile");
  const times = page.locator("#times");
  await times.getByRole("button", { name: "Add window, Monday" }).click();
  await times.getByRole("button", { name: "Add window, Monday" }).click(); // starts where the first ends
  await times.getByLabel("Monday window start").nth(1).selectOption("20:00");
  await expect(times.getByText("Overlaps another window on this day.")).toBeVisible();
  await expect(times.getByRole("button", { name: "Save study times" })).toBeDisabled();
  await times.getByLabel("Monday window start").nth(1).selectOption("21:00");
  await expect(times.getByText("Overlaps another window on this day.")).toHaveCount(0);
  await times.getByRole("button", { name: "Save study times" }).click();
  await expect(times.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("#times").getByLabel("Monday window start")).toHaveCount(2);
  await page.goto("/learn");
  await expect(page.getByTestId("next-window")).toContainText(/Next study window|Now: your study window/);
});

test("timer: a custom 37-minute focus block starts, and I'm done cancels one under a minute", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/plan");
  await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  await page.getByRole("group", { name: "Focus block length" }).getByRole("button", { name: "Custom" }).click();
  await page.getByLabel("Focus block length, in minutes").fill("37");
  await page.getByRole("button", { name: "Start focus block" }).click();
  await expect(page.getByTestId("chip-time")).toBeVisible();
  const cur = await (await page.request.get("/api/v1/academy/me/blocks/current")).json() as { block: { startedAt: string; plannedEndAt: string } };
  expect(Date.parse(cur.block.plannedEndAt) - Date.parse(cur.block.startedAt)).toBe(37 * 60_000);
  await page.getByRole("button", { name: /I.m done/ }).click();
  await expect(page.getByText(/Less than a minute so far/)).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByTestId("panel-announce")).toHaveText(/Too short to count; block cancelled/);
});

test("timer: I'm done logs the real minutes of an older block", async ({ page }) => {
  test.skip(!hasDb, "needs E2E_DATABASE_URL to age the block");
  await at(page, 1440);
  await page.goto("/learn/plan");
  await page.getByRole("button", { name: "Start focus block" }).click();
  await expect(page.getByTestId("chip-time")).toBeVisible();
  sql(`UPDATE academy.focus_blocks SET started_at = now() - interval '10 minutes', planned_end_at = now() + interval '15 minutes' WHERE user_id = ${UID} AND completed_at IS NULL AND cancelled_at IS NULL;`, { email: L.email });
  await page.reload();
  await page.getByRole("button", { name: /I.m done/ }).click();
  await expect(page.getByText(/Log (9|10|11) min and finish\?/)).toBeVisible();
  await page.getByRole("button", { name: "Log and finish" }).click();
  await expect(page.getByTestId("panel-announce")).toHaveText(/Focus block logged/);
});

test("portfolio: empty state, then public (copy, preview) and hidden (notice, disabled)", async ({ page, context }) => {
  await at(page, 1440);
  await page.goto("/learn/portfolio");
  await expect(page.getByTestId("portfolio-empty")).toBeVisible();
  await expect(page.getByRole("link", { name: "Start your capstone" })).toBeVisible();

  test.skip(!hasDb, "public and hidden states need E2E_DATABASE_URL");
  const slug = `e2e-${tag}`;
  sql(`INSERT INTO academy.portfolios (id, user_id, slug, headline, is_public, consented_at, updated_at) VALUES (gen_random_uuid(), ${UID}, :'slug', 'E2E headline', true, now(), now());`, { email: L.email, slug });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/learn/portfolio");
  const url = await page.getByLabel("Your public link").inputValue();
  expect(url).toMatch(new RegExp(`^https?://.+/p/${slug}$`));
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  const preview = page.getByRole("link", { name: /Preview/ });
  await expect(preview).toHaveAttribute("target", "_blank");
  await expect(preview).toHaveAttribute("rel", /noopener/);
  await expect(preview).toHaveAttribute("href", url);

  sql(`UPDATE academy.portfolios SET hidden_at = now(), hidden_reason = 'Checking a link', hidden_by = gen_random_uuid() WHERE user_id = ${UID};`, { email: L.email });
  await page.reload();
  await expect(page.getByTestId("hidden-notice")).toContainText("Hidden by Frixel for review: Checking a link");
  await expect(page.getByRole("button", { name: "Copy link" })).toBeDisabled();
});

test("download my data: a file on success, clear messages for 401, 429 and a network failure", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/profile");
  const data = page.locator("#data");
  const [download] = await Promise.all([page.waitForEvent("download"), data.getByRole("button", { name: "Download my data" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^frixel-my-data-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(data.getByText("Your data was downloaded as a JSON file.")).toBeVisible();
  for (const [status, text] of [[401, "Your session has ended"], [429, "Try again in a few minutes"]] as const) {
    await page.route("**/api/v1/academy/me/export", (r) => r.fulfill({ status, body: "{}", contentType: "application/json" }));
    await data.getByRole("button", { name: "Download my data" }).click();
    await expect(data.getByText(text)).toBeVisible();
    await page.unroute("**/api/v1/academy/me/export");
  }
  await page.route("**/api/v1/academy/me/export", (r) => r.abort());
  await data.getByRole("button", { name: "Download my data" }).click();
  await expect(data.getByText("Could not reach the server")).toBeVisible();
});

test("feedback list: empty state, then a triaged note with its status and no staff note", async ({ page }) => {
  await at(page, 1440);
  await page.goto("/learn/profile");
  await expect(page.getByTestId("feedback-empty")).toHaveText("You haven’t sent feedback yet.");
  const sent = await page.request.post("/api/v1/academy/me/feedback", { data: { text: "Make the timer bigger", page: "/learn" }, headers: CSRF });
  expect(sent.status()).toBe(201);
  await page.reload();
  const list = page.getByTestId("feedback-list");
  await expect(list).toContainText("Make the timer bigger");
  await expect(list).toContainText("Received");
  test.skip(!hasDb, "triage needs E2E_DATABASE_URL");
  sql(`UPDATE academy.pilot_feedback SET status = 'planned', staff_note = 'STAFF-ONLY-NOTE', triaged_at = now(), triaged_by = gen_random_uuid() WHERE user_id = ${UID};`, { email: L.email });
  await page.reload();
  await expect(page.getByTestId("feedback-list")).toContainText("Planned");
  await expect(page.locator("body")).not.toContainText("STAFF-ONLY-NOTE");
});

for (const width of [390, 1440]) {
  test(`axe: profile, portfolio, study and dashboard at ${width}`, async ({ page }) => {
    await at(page, width, width === 390 ? 844 : 900);
    for (const path of ["/learn/profile", "/learn/portfolio", "/learn/study", "/learn"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), `${path} at ${width}`).toEqual([]);
    }
  });
}

test("no horizontal scroll at 360 on any learner page", async ({ page }) => {
  await at(page, 360, 740);
  const map = await (await page.request.get("/api/v1/academy/me/paths/prompt-engineering/map")).json() as { capstone: { slug: string } | null; courses: { slug: string; lessons: { slug: string }[] }[] };
  const course = map.courses.find((c) => c.lessons.length > 0);
  const paths = ["/learn", "/learn/study", "/learn/plan", "/learn/review", "/learn/map", "/learn/journal", "/learn/method", "/learn/portfolio", "/learn/profile", "/learn/start", "/learn/welcome",
    "/learn/guides/postgresql-nodejs-ubuntu-24-04"];
  if (course) paths.push(`/learn/courses/${course.slug}`, `/learn/courses/${course.slug}/${course.lessons[0]!.slug}`);
  if (map.capstone) paths.push(`/learn/capstone/${map.capstone.slug}`);
  const wide: string[] = [];
  for (const p of paths) {
    await page.goto(p);
    await page.waitForLoadState("networkidle");
    const over = await page.evaluate(() => (document.scrollingElement?.scrollWidth ?? 0) - window.innerWidth);
    if (over > 0) wide.push(`${p} (+${over}px)`);
  }
  expect(wide, "pages wider than a 360px screen").toEqual([]);
});
