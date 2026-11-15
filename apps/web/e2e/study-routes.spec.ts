import { expect, test } from "@playwright/test";
import { signIn } from "./support";

// The merged lesson page's addresses: /learn/study resolves to the next lesson, the lesson lives under /learn/study/:course/:lesson,
// the own-session page is /learn/study/own, and the old session addresses forward there.
test.describe("study routes", () => {
  test("/learn/study resolves to the next lesson and shows the session plan", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.goto("/learn/study");
    await expect(page).toHaveURL(/\/learn\/study\/[^/]+\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Session steps" })).toBeVisible();
  });

  test("the old /learn/plan address forwards to the same lesson", async ({ page }) => {
    await signIn(page);
    await page.goto("/learn/study");
    const lessonUrl = page.url();
    await page.goto("/learn/plan");
    await expect(page).toHaveURL(lessonUrl);
  });

  test("/learn/study/own is the start form; ?run=1 is the running own session; the old addresses forward", async ({ page }) => {
    await signIn(page);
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
    await expect(page.locator("#session-lesson")).toHaveCount(0);
  });
});
