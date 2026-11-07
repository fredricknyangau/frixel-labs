import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./support";

test("landing: one CTA label, Sign in link, native FAQ, no prices", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Learn prompt engineering");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  const ctas = page.getByRole("link", { name: "Request pilot access" });
  expect(await ctas.count()).toBeGreaterThanOrEqual(1);
  const first = page.locator("#faq details").first();
  await first.locator("summary").click();
  await expect(first).toHaveAttribute("open", "");
  await expect(page.locator("main")).not.toContainText(/\$|\bKES\b|\bUSD\b|\bprices?\b|\bpricing\b/);
  await expectNoAxeViolations(page);
});

test("request access: errors are inline and summarised, then success", async ({ page }) => {
  await page.goto("/request-access");
  await page.getByRole("button", { name: "Request pilot access" }).last().click();
  const summary = page.getByRole("alert").filter({ hasText: "things to fix" });
  await expect(summary).toBeVisible();
  await expect(summary).toBeFocused();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByText("Tick the box so we can store your answers and email you.")).toBeVisible();
  await expect(page.getByLabel(/^Name/)).toHaveAttribute("aria-invalid", "true");
  await expectNoAxeViolations(page);

  await page.getByLabel(/^Name/).fill("Test Person");
  await page.getByLabel(/^Email/).fill("not-an-email");
  await page.getByRole("button", { name: "Request pilot access" }).last().click();
  await expect(page.getByText("Enter an email like amina@example.com.")).toBeVisible();

  const why = page.getByLabel(/Why prompt engineering/);
  await why.fill("To test the counter");
  await expect(page.getByText("19 of 500 characters")).toBeVisible();
  await page.getByLabel(/^Email/).fill(`e2e-${Date.now()}@example.com`);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Request pilot access" }).last().click();
  await expect(page.getByRole("status").filter({ hasText: "REQUEST RECEIVED" })).toBeVisible();
  await expect(page.getByText("We have your request, Test.")).toBeVisible();
});

test("landing at 390px: no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
