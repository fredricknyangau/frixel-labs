import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, signIn } from "./support";

test("roadmap: List is the default at 390px, modules are buttons, the detail panel follows the selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/learn/map");
  await expect(page.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
  const modules = page.locator("ol button[aria-controls=module-detail]");
  expect(await modules.count()).toBeGreaterThanOrEqual(6);
  await modules.nth(1).click();
  await expect(modules.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#module-detail h2")).toContainText("How a model reads a prompt");
  await expect(page.getByRole("list", { name: "Legend" })).toBeVisible();
  await expectNoAxeViolations(page);
});

test("roadmap: Map view at 1440px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await page.goto("/learn/map");
  await expect(page.getByRole("button", { name: "Map" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "List" }).click();
  await page.getByRole("button", { name: "Map" }).click();
  await expectNoAxeViolations(page);
});
