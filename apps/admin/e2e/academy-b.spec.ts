import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createLearnerWithQuizAttempt } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin, signInAsNewStaff } from "./support/session";

/** Academy management, slice B: the Learning page and the learner Progress and Attempts tabs. */
const SHOTS = "e2e-screenshots";
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;
const COURSE = "prompt-engineering";
const LESSON = /What a model reads and writes/i;
const LESSON_SLUG = "what-a-model-reads-and-writes";

test.describe("Academy slice B", () => {
  test("admin: learning page shows per-lesson bars and most-missed questions, driven by the URL", async ({ page }) => {
    await createLearnerWithQuizAttempt();
    await signInAsNewAdmin(page);
    await page.goto(`/academy/learning?course=${COURSE}`);
    await expect(page.getByRole("heading", { name: "Learning", level: 1 })).toBeVisible();
    const lessons = page.getByRole("table", { name: "Per-lesson completion and quiz pass rate" });
    await expect(lessons).toBeVisible();
    await expect(lessons.locator("svg[role='img']").first()).toBeVisible();
    await expect(lessons.getByRole("row").filter({ hasText: LESSON })).toContainText("1");
    await expect(page.getByRole("heading", { name: "Most-missed questions" })).toBeVisible();

    // The date range lives in the URL; a window in the past is empty, not an error.
    await page.getByLabel("From", { exact: true }).fill("2020-01-01");
    await page.getByLabel("To", { exact: true }).fill("2020-01-31");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/from=2020-01-01&to=2020-01-31/);
    await expect(page.getByText("No learner activity in this window.")).toBeVisible();
  });

  test("an invalid range shows a clear message", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto(`/academy/learning?course=${COURSE}&from=2026-11-08&to=2026-11-07`);
    await expect(page.getByText(/date range is not valid/i)).toBeVisible();
  });

  test("instructor can open the learning page", async ({ page }) => {
    await signInAsNewStaff(page, "instructor");
    await page.goto("/academy/learning");
    await expect(page.getByRole("navigation", { name: "Academy" }).getByRole("link", { name: "Learning" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Learning", level: 1 })).toBeVisible();
  });

  test("learner detail: Progress lists lessons, Attempts lists scores and never answers", async ({ page }) => {
    const { email } = await createLearnerWithQuizAttempt();
    await signInAsNewAdmin(page);
    await page.goto(`/academy/learners?q=${encodeURIComponent(email)}`);
    await page.getByRole("link", { name: "E2E learner" }).first().click();
    await page.getByRole("link", { name: "Progress" }).click();
    await expect(page.getByRole("table", { name: "Lesson progress" })).toContainText(LESSON);
    await page.getByRole("link", { name: "Attempts" }).click();
    const attempts = page.getByRole("table", { name: "Quiz attempts" });
    await expect(attempts).toContainText(LESSON_SLUG);
    await expect(attempts).toContainText("%");
    await expect(page.getByText(/answers a learner gave are not shown/i)).toBeVisible();
    await page.getByRole("navigation", { name: "Detail page tabs" }).getByRole("link", { name: "Overview" }).click();
    await expect(page.getByText("What staff can and cannot see")).toBeVisible(); // the ADR-0017 panel stays
  });

  for (const size of SIZES) {
    test(`axe and screenshots at ${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      const { email } = await createLearnerWithQuizAttempt();
      await signInAsNewAdmin(page);
      mkdirSync(SHOTS, { recursive: true });
      await page.goto(`/academy/learning?course=${COURSE}`);
      await expect(page.locator("main#main")).toBeVisible();
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${SHOTS}/b-learning-${size.name}.png`, fullPage: true });
      await page.goto(`/academy/learners?q=${encodeURIComponent(email)}`);
      await page.getByRole("link", { name: "E2E learner" }).first().click();
      for (const tab of ["progress", "attempts"]) {
        await page.getByRole("link", { name: new RegExp(`^${tab}$`, "i") }).click();
        await expectNoAxeViolations(page);
        await page.screenshot({ path: `${SHOTS}/b-learner-${tab}-${size.name}.png`, fullPage: true });
      }
    });
  }
});
