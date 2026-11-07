import { expect, test } from "@playwright/test";
import { signIn } from "./support";

test.describe("learner shell", () => {
  test("390px: the sidebar collapses to a top bar with a Menu button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toHaveAttribute("aria-controls", "fx-nav-compact");
    await expect(page.getByRole("link", { name: "Review" })).toBeHidden();
    await menu.click();
    await expect(page.getByRole("button", { name: "Close" })).toHaveAttribute("aria-expanded", "true");
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    for (const name of ["Today’s session", "Review", "Roadmap", "Journal", "Method trial"]) await expect(nav.getByRole("link", { name })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); // no horizontal page scroll
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  test("1440px: the full sidebar shows, marks the current page, and Study partner is not a link", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Roadmap" }).click();
    await expect(page).toHaveURL(/\/learn\/map/);
    await expect(nav.getByRole("link", { name: "Roadmap" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Study partner")).toBeVisible();
    await expect(page.getByRole("link", { name: /study partner/i })).toHaveCount(0);
    await expect(page.getByText("PLANNED").first()).toBeVisible();
  });

  test("keyboard: the skip link is first and moves focus to the main content", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.goto("/learn"); // a fresh load: the first Tab stop must be the skip link
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("feedback card: an empty note is refused, a real one is sent", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.getByRole("button", { name: "Send feedback" }).click();
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Write a sentence first" })).toBeVisible();
    await page.getByLabel("What should we change?").fill("E2E: the roadmap list is easy to scan.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByText("Thanks. Your note is with the Academy team.")).toBeVisible();
  });
});
