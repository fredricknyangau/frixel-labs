import { expect, test, type Page } from "@playwright/test";
import { createInviteToken, createLearner, PASSWORD } from "./accounts";
import { completeSessionsFor } from "./support";

const tag = Date.now().toString(36);
const A = { name: `Alice ${tag}`, email: "", password: PASSWORD };
let aId = "";

async function login(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel(/e-?mail/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/learn/);
  // The learner routes now show a loading skeleton first, so the first-visit redirect to /learn/welcome can land a moment
  // after the URL changes. Let it settle before the test navigates somewhere else.
  await page.waitForLoadState("networkidle");
}
const keys = (page: Page) => page.evaluate(() => Object.keys(localStorage));
async function expectSignedInAs(page: Page, name: string) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

test.beforeAll(async () => {
  const a = await createLearner(A.name);
  A.email = a.email;
});

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await login(page, A.email);
  aId = await page.evaluate(async () => (await (await fetch("/api/v1/auth/me")).json()).user.id);
});

test("A signed in, B's invite: notice, sign out, B creates an account and signs in as B", async ({ page }) => {
  const b = createInviteToken("bob");
  await page.goto(`/invite/${b.token}`);
  await expect(page.getByTestId("signed-in-notice")).toHaveText(`You're signed in as ${A.name}. This invite is for a new account.`);
  await expect(page.getByLabel("Your name")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out and continue" }).click();
  await expect(page.getByLabel("Your name")).toBeVisible(); // the invite page reloaded, signed out
  const bName = `Bob ${tag}`;
  await page.getByLabel("Your name").fill(bName);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/login\?created=1/);
  await login(page, b.email);
  await expectSignedInAs(page, bName);
  await expect(page.getByText(A.name)).toHaveCount(0);
});

test("A signed in, /login: notice; 'Sign in as someone else' then B's dashboard", async ({ page }) => {
  const b = await createLearner(`Bea ${tag}`);
  await page.goto("/login");
  await expect(page.getByTestId("signed-in-notice")).toHaveText(`You're signed in as ${A.name}.`);
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in as someone else" }).click();
  await expect(page.getByRole("button", { name: /^sign in$/i })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, b.email);
  await expectSignedInAs(page, b.displayName);
});

test("/login?created=1 never redirects a signed-in visitor", async ({ page }) => {
  await page.goto("/login?created=1");
  await expect(page).toHaveURL(/\/login\?created=1/);
  await expect(page.getByRole("button", { name: /^sign in$/i })).toBeVisible();
});

test("A's unsaved journal draft does not reach B, and no frixel.<A id>.* keys remain", async ({ page }) => {
  const b = await createLearner(`Ben ${tag}`);
  // The journal page opens after a learner's first completed session (journey v2): give A and B one each.
  test.skip(!process.env.E2E_DATABASE_URL, "needs E2E_DATABASE_URL to give the learners a completed session");
  expect(completeSessionsFor(A.email) && completeSessionsFor(b.email)).toBe(true);
  await page.goto("/learn/journal");
  await page.getByLabel(/learn/i).first().fill("A's private draft");
  await expect.poll(async () => (await keys(page)).some((k) => k.startsWith(`frixel.${aId}.draft.`))).toBe(true);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/login$/);
  expect((await keys(page)).filter((k) => k.startsWith("frixel."))).toEqual([]);
  await login(page, b.email);
  await page.goto("/learn/journal");
  for (const f of await page.locator("textarea[id^=j-]").all()) await expect(f).toHaveValue("");
  expect((await keys(page)).filter((k) => k.startsWith(`frixel.${aId}.`))).toEqual([]);
});

test("a failed logout shows the error and keeps A signed in", async ({ page }) => {
  await page.goto("/learn");
  await page.route("**/api/v1/auth/logout", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Couldn't sign out. Check your connection and try again.")).toBeVisible();
  await expect(page).toHaveURL(/\/learn/);
  await page.unroute("**/api/v1/auth/logout");
  await page.reload();
  await expectSignedInAs(page, A.name);
});

test("Back after sign-out does not show A's dashboard", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/login$/);
  await page.goBack();
  await page.waitForLoadState("load");
  await expect(page).toHaveURL(/\/login/); // the dashboard redirects signed-out visitors
  await expect(page.getByRole("button", { name: "Account menu" })).toHaveCount(0);
});
