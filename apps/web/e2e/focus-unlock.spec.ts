import { expect, test, type Page } from "@playwright/test";
import { ageOpenBlock, cancelOpenBlock, needsDatabase, signIn } from "./support";

/**
 * Bug 2: the check unlocks from the SERVER's session after a focus block ends, for both triggers (timer at 0, "I'm done"), and a
 * failed end shows an error with a retry and never unlocks on a guess. An own session needs no lesson, so these do not depend on
 * which lesson the test learner is on. Aging a block needs E2E_DATABASE_URL (local or CI only).
 */
test.describe.configure({ mode: "serial" });
test.skip(needsDatabase(), "needs E2E_DATABASE_URL to age the focus block (skips locally; fails in CI)");

const check = (page: Page) => page.getByRole("button", { name: "I’ve finished, check me" });

async function startOwnBlock(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await cancelOpenBlock(page);
  await page.goto("/learn/plan?own=1");
  await page.getByLabel("Goal for this session").fill("Own goal for the unlock test");
  await page.getByRole("button", { name: "Start focus block" }).click();
  await expect(page.getByRole("timer")).toHaveAttribute("aria-label", /Focus block, \d+ minutes/);
  await expect(check(page)).toBeDisabled(); // locked while the block runs
}

test("I'm done unlocks the check from the server, with no manual refresh", async ({ page }) => {
  await startOwnBlock(page);
  expect(ageOpenBlock(10, 900)).toBe(true);
  await page.reload();
  await expect(check(page)).toBeDisabled();
  await page.getByRole("button", { name: /I.m done/ }).click();
  await page.getByRole("button", { name: "Log and finish" }).click();
  await expect(check(page)).toBeEnabled();
});

test("the timer reaching 0 unlocks the check through the same finish call", async ({ page }) => {
  await startOwnBlock(page);
  expect(ageOpenBlock(25, 20)).toBe(true); // ends 20 s ahead on the server clock
  await page.clock.install();
  await page.reload();
  await expect(page.getByRole("timer")).toHaveAttribute("aria-label", /Focus block/);
  await expect(check(page)).toBeDisabled();
  const finish = page.waitForResponse((r) => /\/blocks\/[^/]+\/finish$/.test(r.url()) && r.request().method() === "POST");
  await page.clock.fastForward(30_000); // the browser clock passes the planned end
  expect((await finish).status()).toBe(200);
  await expect(check(page)).toBeEnabled();
});

test("a failed end shows an error and a retry, does not unlock, then unlocks once the server answers", async ({ page }) => {
  let fail = true;
  await page.route("**/academy/me/blocks/*/finish", (route) => (fail
    ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "Service unavailable" }) })
    : route.continue()));
  await startOwnBlock(page);
  expect(ageOpenBlock(10, 900)).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: /I.m done/ }).click();
  await page.getByRole("button", { name: "Log and finish" }).click();
  const error = page.getByTestId("end-error");
  await expect(error).toBeVisible();
  await expect(check(page)).toBeDisabled(); // no optimistic unlock
  fail = false;
  await error.getByRole("button", { name: "Try again" }).click();
  await expect(error).toBeHidden();
  await expect(check(page)).toBeEnabled();
});
