import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin } from "./support/session";

test.describe("products and brand", () => {
  test("products: the registry lists what exists with a health result each; leads are explained as absent", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.getByRole("link", { name: "Products" }).click();
    await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();

    for (const name of ["Frixel Academy", "Company website", "Admin console"]) await expect(page.getByText(name, { exact: true })).toBeVisible();
    // The Academy row pings this API, which is running for the test: it must report "up" (text, not colour only).
    const academy = page.getByRole("row").filter({ hasText: "Frixel Academy" });
    await expect(academy.getByText("up", { exact: true })).toBeVisible();
    await expect(academy.getByText("pilot", { exact: true })).toBeVisible();
    // No health URL is configured for the site in this environment: shown honestly, not faked.
    await expect(page.getByRole("row").filter({ hasText: "Company website" }).getByText("not configured")).toBeVisible();
    await expect(page.getByText(/Leads are not part of this release/)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("brand: tokens, type and principles are shown as text, accessible", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.getByRole("link", { name: "Brand" }).click();
    await expect(page.getByRole("heading", { name: "Brand" })).toBeVisible();
    await expect(page.getByText("#C6F115")).toBeVisible();
    await expect(page.getByText("accent", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Inter for interface and body text.")).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
