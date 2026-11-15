import { expect, test } from "@playwright/test";
import { signIn } from "./support";

test.describe("learner shell", () => {
  test("390px: a bottom nav replaces the sidebar, with Today, Path, Review and Me", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    const nav = page.getByTestId("bottom-nav");
    await expect(nav).toBeVisible();
    await expect(page.getByRole("button", { name: "Menu", exact: true })).toHaveCount(0);
    await expect(page.locator("#fx-sidebar")).toBeHidden();
    await expect(nav.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
    for (const name of ["Path", "Review"]) await expect(nav.getByRole("link", { name })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Me" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); // no horizontal page scroll
  });

  test("1440px: the full sidebar shows, marks the current page, and no planned feature is listed", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await expect(page.getByTestId("bottom-nav")).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Roadmap" }).click();
    await expect(page).toHaveURL(/\/learn\/map/);
    await expect(nav.getByRole("link", { name: "Roadmap" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Study partner")).toHaveCount(0);
    await expect(page.getByText("PLANNED")).toHaveCount(0);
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

  test("keyboard: the skip link pressed while the page is still streaming still lands focus on the main content (#46)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.goto("/learn", { waitUntil: "commit" }); // do not wait for load: the loading skeleton may still be on screen
    await page.waitForSelector("a[href='#main-content']", { state: "attached" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    await expect(page.locator("#main-content")).toHaveCount(1); // the skeleton never carries the landmark id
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
