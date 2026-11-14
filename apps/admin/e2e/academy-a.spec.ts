import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createAccount } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin, signInAsNewStaff } from "./support/session";

/**
 * Academy management, slice A: Courses, Course detail (modules, enrolments, versions) and Content.
 * Needs the local stack and PUBLISHED content in the local database (npm -w @frixel/api run cli -- publish-content).
 */
const SHOTS = "e2e-screenshots"; // gitignored
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;
const COURSE = "build-with-ai-ship-it-properly";

test.describe("Academy slice A", () => {
  test("admin: courses list links to a course with modules, enrolments and versions", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/academy/courses");
    await expect(page.getByRole("heading", { name: "Courses", level: 1 })).toBeVisible();
    await expect(page.getByRole("table", { name: "Courses" }).getByRole("link", { name: /Build with AI, Ship It Properly/ }).first()).toBeVisible();
    await page.getByRole("table", { name: "Courses" }).locator(`a[href="/academy/courses/${COURSE}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/academy/courses/${COURSE}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Build with AI, Ship It Properly");
    await expect(page.getByText(/Quiz:|No quiz/).first()).toBeVisible();

    await page.getByRole("link", { name: /^Versions/ }).click();
    await expect(page.getByRole("table", { name: "Course versions" })).toContainText("v1");

    await page.getByRole("link", { name: /^Enrolments/ }).click();
    await expect(page.getByRole("button", { name: "Grant access…" })).toBeVisible();
  });

  test("admin: grant access from the course page, then revoke it with a reason", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createAccount("learner");
    await page.goto(`/academy/courses/${COURSE}?tab=enrolments`);
    await page.getByRole("button", { name: "Grant access…" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/Find a learner/).fill(email.slice(0, 20));
    await dialog.getByRole("button", { name: /E2E learner/ }).first().click();
    await dialog.getByLabel(/Reason/).fill("Cohort test");
    await dialog.getByRole("button", { name: /Grant access to/ }).click();
    await expect(dialog).toBeHidden();
    const row = page.getByRole("row").filter({ hasText: "E2E learner" }).first();
    await expect(row).toContainText("•••••@example.com");
    await expect(row).toContainText("active");

    await row.getByRole("button", { name: /Revoke access for/ }).click();
    const confirm = page.getByRole("dialog");
    await confirm.getByLabel(/Reason/).fill("Cohort test over");
    await confirm.getByRole("button", { name: "Revoke access" }).click();
    await expect(confirm).toBeHidden();
    await page.getByRole("link", { name: "Revoked" }).click();
    await expect(page.getByRole("row").filter({ hasText: "E2E learner" }).first()).toContainText("revoked");
  });

  test("unknown course is the not-found page", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/academy/courses/does-not-exist");
    await expect(page.getByText(/not found/i).first()).toBeVisible();
  });

  test("instructor: sees Courses and Content, read-only (no grant or revoke)", async ({ page }) => {
    await signInAsNewStaff(page, "instructor");
    await page.goto("/academy/courses");
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Courses" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Content" })).toBeVisible();
    await page.goto(`/academy/courses/${COURSE}?tab=enrolments`);
    await expect(page.getByRole("button", { name: "Grant access…" })).toHaveCount(0);
    await page.goto("/academy/content");
    await expect(page.getByRole("heading", { name: "Content", level: 1 })).toBeVisible();
  });

  test("content page shows publish history (empty state or runs)", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/academy/content");
    await expect(page.getByRole("heading", { name: "Publish history" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Publish history" }).or(page.getByText("No publish runs yet"))).toBeVisible();
  });

  for (const size of SIZES) {
    test(`axe and screenshots at ${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await signInAsNewAdmin(page);
      mkdirSync(SHOTS, { recursive: true });
      const pages: Array<[string, string]> = [
        ["courses", "/academy/courses"],
        ["course-modules", `/academy/courses/${COURSE}`],
        ["course-enrolments", `/academy/courses/${COURSE}?tab=enrolments`],
        ["course-versions", `/academy/courses/${COURSE}?tab=versions`],
        ["content", "/academy/content"],
      ];
      for (const [name, path] of pages) {
        await page.goto(path);
        await expect(page.locator("main#main")).toBeVisible();
        await expectNoAxeViolations(page);
        await page.screenshot({ path: `${SHOTS}/a-${name}-${size.name}.png`, fullPage: true });
      }
    });
  }
});
