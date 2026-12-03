import { expect, test } from "@playwright/test";
import { cancelOpenBlock, completeLessonsBefore, needsDatabase, signIn } from "./support";

// The merged lesson page's addresses: /learn/study resolves to the next lesson, the lesson lives under /learn/study/:course/:lesson,
// the own-session page is /learn/study/own, and the old session addresses forward there.
test.describe("study routes", () => {
  test("/learn/study resolves to the next lesson and shows the session plan", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await cancelOpenBlock(page);
    await page.goto("/learn/study");
    await expect(page).toHaveURL(/\/learn\/study\/[^/]+\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Session steps" })).toBeVisible();
  });

  test("the old /learn/plan address forwards to the same lesson", async ({ page }) => {
    await signIn(page);
    await cancelOpenBlock(page);
    await page.goto("/learn/study");
    await expect(page).toHaveURL(/\/learn\/study\/[^/]+\/[^/]+$/);
    const lessonUrl = page.url();
    await page.goto("/learn/plan");
    await expect(page).toHaveURL(lessonUrl);
  });

  test("/learn/study/own is the start form; ?run=1 is the running own session; the old addresses forward", async ({ page }) => {
    await signIn(page);
    await cancelOpenBlock(page);
    await page.goto("/learn/study/own");
    await expect(page.getByRole("heading", { level: 1, name: "Start my own session" })).toBeVisible();
    await page.goto("/learn/session/new");
    await expect(page.getByRole("heading", { level: 1, name: "Start my own session" })).toBeVisible();
    await page.goto("/learn/plan?own=1");
    await expect(page).toHaveURL(/\/learn\/study\/own\?run=1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  });

  test("a lesson that is locked by prerequisites is reachable by URL but shows the lock screen and no lesson content", async ({ page }) => {
    await signIn(page);
    const map = await (await page.request.get("/api/v1/academy/me/paths/build-with-ai/map")).json() as { courses: { slug: string; lessons: { slug: string; state: string }[] }[] };
    const course = map.courses[0]!;
    const locked = course.lessons.find((l) => l.state === "locked");
    test.skip(!locked, "the seeded learner has no locked lesson");
    await page.goto(`/learn/study/${course.slug}/${locked!.slug}`);
    await expect(page.getByRole("heading", { name: "This lesson is locked" })).toBeVisible();
    await expect(page.locator("#lesson-article")).toHaveCount(0);
  });

  test("a running own-session block blocks starting another session: the conflict screen offers back or close", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await cancelOpenBlock(page);
    const h = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
    const made = await page.request.post("/api/v1/academy/me/sessions", { headers: h, data: { goalText: "Conflict check", plannedMinutes: 25 } });
    expect(made.ok()).toBe(true);
    const id = (await made.json()).id as string;
    const block = await page.request.post(`/api/v1/academy/me/sessions/${id}/blocks`, { headers: h, data: { kind: "focus", minutes: 25 } });
    expect(block.ok()).toBe(true);
    await page.goto("/learn/study");
    await expect(page.getByRole("heading", { level: 1, name: /You are mid-session on your own session/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Back to your own session/ })).toBeVisible();
    await page.getByRole("button", { name: /^Close it and start/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  });

  test("a completed lesson opens in review mode; Study again starts a session on it", async ({ page }) => {
    test.skip(needsDatabase(), "needs E2E_DATABASE_URL to mark lessons completed; skips locally, fails in CI");
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await cancelOpenBlock(page);
    const map = await (await page.request.get("/api/v1/academy/me/paths/build-with-ai/map")).json() as { courses: { slug: string; lessons: { slug: string }[] }[] };
    const course = map.courses[0]!;
    await completeLessonsBefore(page, course.lessons[1]!.slug); // lesson 1 is now completed
    await page.goto(`/learn/study/${course.slug}/${course.lessons[0]!.slug}`);
    await page.getByRole("button", { name: "Jump to the last page" }).click();
    await expect(page.locator(".leaf")).toHaveCount(0);
    await expect(page.getByTestId("review-mode")).toBeVisible();
    await expect(page.getByRole("heading", { name: "You completed this lesson" })).toBeVisible();
    // My notes: add, edit, delete (the API always had edit and delete; the page was append-only)
    await page.getByLabel("Add a note").fill("first draft");
    await page.getByRole("button", { name: "Save note" }).click();
    await expect(page.getByText("first draft")).toBeVisible();
    await page.getByRole("button", { name: /^Edit note: first draft/ }).click();
    await page.getByLabel("Edit note").fill("second draft");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("second draft")).toBeVisible();
    await page.getByRole("button", { name: /^Delete note: second draft/ }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("second draft")).toHaveCount(0);
    await page.getByRole("link", { name: "Study again" }).click();
    await expect(page).toHaveURL(/\?again=1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  });

  test("the old lesson address forwards (308) to the merged page and keeps the query and the #fragment", async ({ page }) => {
    await signIn(page);
    const map = await (await page.request.get("/api/v1/academy/me/paths/build-with-ai/map")).json() as { courses: { slug: string; lessons: { slug: string }[] }[] };
    const course = map.courses[0]!, lesson = course.lessons[0]!.slug;
    const res = await page.request.get(`/learn/courses/${course.slug}/${lesson}?x=1`, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(new URL(res.headers()["location"]!, page.url()).pathname + new URL(res.headers()["location"]!, page.url()).search).toBe(`/learn/study/${course.slug}/${lesson}?x=1`);
    await page.goto(`/learn/courses/${course.slug}/${lesson}?x=1#takeaways`);
    await expect(page).toHaveURL(new RegExp(`/learn/study/${course.slug}/${lesson}\\?x=1#takeaways$`));
  });

  test("tools sit beside the paper and stay in view when there is room; below that they open as a sheet", async ({ page }) => {
    await signIn(page);
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto("/learn/study");
    const tools = page.locator("#session-tools");
    await expect(tools).toBeVisible();
    const box = await tools.boundingBox();
    const paper = await page.locator("#main-content").boundingBox();
    expect(box!.x).toBeGreaterThan(paper!.x + paper!.width - 1); // beside the paper, not wrapped under it
    expect(await tools.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
    await page.setViewportSize({ width: 1100, height: 800 }); // 1100 minus the full sidebar leaves no room beside the paper
    await expect(page.getByRole("button", { name: "Tools", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Tools", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Reading" })).toBeVisible();
  });
});
