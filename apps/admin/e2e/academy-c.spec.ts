import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createLearnerWithCommunityData } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin, signInAsNewStaff } from "./support/session";

/** Academy management, slice C: Feedback, Portfolios, Capstones and the Outcomes tab. */
const SHOTS = "e2e-screenshots";
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;

test.describe("Academy slice C", () => {
  test("feedback: open an item, triage it with a note, and find it under Planned", async ({ page }) => {
    const { feedback } = await createLearnerWithCommunityData();
    await signInAsNewAdmin(page);
    await page.goto("/academy/feedback");
    await expect(page.getByRole("heading", { name: "Feedback", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: feedback.slice(0, 30) }).first().click();
    await expect(page.getByLabel(/Note for staff/)).toBeVisible(); // the drawer is open
    await page.getByLabel("Status", { exact: true }).selectOption("planned");
    await page.getByLabel(/Note for staff/).fill("Will fix in the next sprint");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("link", { name: "Planned" }).click();
    await expect(page.getByRole("table", { name: "Learner feedback" })).toContainText(feedback.slice(0, 30));
  });

  test("portfolios: hide for review with a reason, see it under Hidden, then unhide", async ({ page }) => {
    const { slug } = await createLearnerWithCommunityData();
    await signInAsNewAdmin(page);
    await page.goto("/academy/portfolios");
    const row = page.getByRole("row").filter({ hasText: slug });
    await expect(row).toContainText("public");
    await expect(row.getByRole("link").first()).toHaveAttribute("href", new RegExp(`/academy/p/${slug}$`));
    await row.getByRole("button", { name: /Hide for review/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Hide for review" })).toBeDisabled(); // needs a reason
    await dialog.getByLabel(/Reason/).fill("Contains a client name");
    await dialog.getByRole("button", { name: "Hide for review" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("link", { name: "Hidden" }).click();
    const hidden = page.getByRole("row").filter({ hasText: slug });
    await expect(hidden).toContainText("Contains a client name");
    await hidden.getByRole("button", { name: /Unhide/ }).click();
    const confirm = page.getByRole("dialog");
    await confirm.getByLabel(/Reason/).fill("Client name removed");
    await confirm.getByRole("button", { name: "Unhide" }).click();
    await expect(confirm).toBeHidden();
    await page.goto("/academy/portfolios");
    await expect(page.getByRole("row").filter({ hasText: slug })).toContainText("public");
  });

  test("capstones: stage counts and the project list", async ({ page }) => {
    await createLearnerWithCommunityData();
    await signInAsNewAdmin(page);
    await page.goto("/academy/capstones");
    await expect(page.getByRole("heading", { name: "Capstones", level: 1 })).toBeVisible();
    await expect(page.getByRole("table", { name: /Learners per stage/ }).filter({ hasText: "Discovery" }).first()).toBeVisible();
    await page.locator('a[href="/academy/capstones/prompt-engineering-capstone"]').click();
    await expect(page.getByRole("table", { name: "Capstone projects" })).toContainText(/E2E community project/);
    await expect(page.getByRole("link", { name: /Submissions: projects and defences/ })).toBeVisible();
  });

  test("outcomes tab shows the public figures and how many are hidden", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/academy");
    await page.getByRole("navigation", { name: "Academy overview tabs" }).getByRole("link", { name: "Outcomes" }).click();
    await expect(page.getByRole("heading", { name: "Public outcomes preview" })).toBeVisible();
    await expect(page.getByText(/figures are hidden because fewer than 10 learners/)).toBeVisible();
  });

  test("instructor: sees Capstones but not Feedback or Portfolios, and the pages refuse", async ({ page }) => {
    await signInAsNewStaff(page, "instructor");
    await page.goto("/academy/capstones");
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Capstones" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Feedback" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Portfolios" })).toHaveCount(0);
    await page.goto("/academy/feedback");
    await expect(page.getByText(/do not have access to feedback/i)).toBeVisible();
    await page.goto("/academy/portfolios");
    await expect(page.getByText(/do not have access to portfolios/i)).toBeVisible();
  });

  for (const size of SIZES) {
    test(`axe and screenshots at ${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await createLearnerWithCommunityData();
      await signInAsNewAdmin(page);
      mkdirSync(SHOTS, { recursive: true });
      const pages: Array<[string, string]> = [
        ["feedback", "/academy/feedback"],
        ["portfolios", "/academy/portfolios"],
        ["capstones", "/academy/capstones"],
        ["outcomes", "/academy?tab=outcomes"],
      ];
      for (const [name, path] of pages) {
        await page.goto(path);
        await expect(page.locator("main#main")).toBeVisible();
        await expectNoAxeViolations(page);
        await page.screenshot({ path: `${SHOTS}/c-${name}-${size.name}.png`, fullPage: true });
      }
      await page.goto("/academy/capstones");
      await page.locator('a[href="/academy/capstones/prompt-engineering-capstone"]').click();
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${SHOTS}/c-capstone-projects-${size.name}.png`, fullPage: true });
    });
  }
});
