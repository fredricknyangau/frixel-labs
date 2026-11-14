import { expect, test, type Page } from "@playwright/test";
import { createAccount, issueEnrolmentCode, PASSWORD } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { freshCode } from "./support/totp";
import { fillCode } from "./support/fill";

/** Any CSP violation or console error on a page is a failure: the nonce-based policy must not break the UI. */
function watchConsole(page: Page) {
  const problems: string[] = [];
  // The browser logs every non-2xx fetch as a console error. A 401/403 here is an EXPECTED API answer
  // (we submit a wrong code or enrolment code on purpose); the UI assertions cover it. Everything else still fails.
  const expected401 = /Failed to load resource: the server responded with a status of (401|403)/;
  page.on("console", (m) => {
    if (expected401.test(m.text())) return;
    if (m.type() === "error" || /content security policy/i.test(m.text())) problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
}

/** The app's own alerts. Next also renders a `role="alert"` route announcer, which must not match. */
const appAlert = (page: Page) => page.locator("p[role='alert']");

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Continue" }).click();
}

test.describe("admin shell", () => {
  test("unauthenticated visitors are sent to sign-in; the page is accessible and carries strict headers", async ({ page }) => {
    const problems = watchConsole(page);
    const redirected = await page.goto("/");
    await expect(page).toHaveURL(/\/sign-in$/);
    expect(redirected?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expectNoAxeViolations(page);

    // Headers of the browser's own navigation (Node cannot resolve *.localhost; Chromium can).
    const response = await page.goto("/sign-in");
    const headers = response!.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["x-robots-tag"]).toContain("noindex");
    expect(headers["cache-control"]).toContain("no-store");
    expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(response?.status()).toBe(200);
    expect(problems).toEqual([]);
  });

  test("a wrong password shows one generic error", async ({ page }) => {
    const { email } = await createAccount("admin");
    await signIn(page, email, "definitely not the password");
    await expect(appAlert(page)).toContainText(/incorrect/i);
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("a learner account cannot use the console", async ({ page }) => {
    const { email } = await createAccount("learner");
    await signIn(page, email);
    await expect(appAlert(page)).toContainText("does not have admin access");
    await page.goto("/");
    await expect(page).toHaveURL(/\/sign-in$/); // the session was ended
  });

  test("staff: enrol an authenticator, reach the console, sign out, sign back in with a code", async ({ page }) => {
    const problems = watchConsole(page);
    const { email } = await createAccount("admin");
    const enrolmentCode = issueEnrolmentCode(email);

    // 1. Password step, then forced to enrol (no authenticator yet).
    await signIn(page, email);
    await expect(page).toHaveURL(/\/mfa$/);
    await expect(page.getByRole("heading", { name: "Set up your authenticator" })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByLabel("Password").fill(PASSWORD);
    // A wrong enrolment code is refused: the password alone is not enough.
    await fillCode(page.getByLabel("Enrolment code"), "A".repeat(43));
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(appAlert(page)).toContainText(/enrolment code is not valid/i);
    await fillCode(page.getByLabel("Enrolment code"), enrolmentCode);
    await page.getByRole("button", { name: "Continue" }).click();

    // 2. Secret shown; prove a code (previous step: the next sign-in will use the current one).
    const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    // The QR code is drawn in the browser (data URL), is at least 200px, and its alt text does not leak the secret.
    const qr = page.getByRole("img", { name: /QR code for adding Frixel Admin/ });
    await expect(qr).toBeVisible();
    expect(await qr.getAttribute("src")).toMatch(/^data:image\//);
    expect(await qr.getAttribute("alt")).not.toContain(secret);
    const box = (await qr.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(200);
    expect(box.height).toBeGreaterThanOrEqual(200);
    await expectNoAxeViolations(page);
    await fillCode(page.getByLabel("6-digit code"), await freshCode(secret, -1));
    await page.getByRole("button", { name: "Verify and turn on" }).click();

    // 3. Recovery codes shown once; cannot continue until acknowledged.
    await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
    await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
    const continueButton = page.getByRole("button", { name: "Continue to the console" });
    await expect(continueButton).toBeDisabled();
    await expectNoAxeViolations(page);
    await page.getByLabel("I have stored these codes somewhere safe").check();
    await continueButton.click();

    // 4. The console shell.
    await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening)/ })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Frixel Labs" }).getByRole("link", { name: "Audit log" })).toBeVisible();
    await expectNoAxeViolations(page);

    // 5. The audit page lists the enrolment event written by the API.
    // Scoped to the sidebar: the home page also has an "Audit log" link in its Recent activity card.
    await page.getByRole("navigation", { name: "Frixel Labs" }).getByRole("link", { name: "Audit log" }).click();
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "identity.mfa.enrolled" }).first()).toBeVisible();
    await expectNoAxeViolations(page);

    // 6. Sign out, sign in again: now a code (not enrolment) is asked for.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/audit");
    await expect(page).toHaveURL(/\/sign-in$/); // no session: the gate holds on every console route
    await signIn(page, email);
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
    await expectNoAxeViolations(page);
    await fillCode(page.getByLabel("6-digit code"), "000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(appAlert(page)).toContainText(/not valid/i);
    await fillCode(page.getByLabel("6-digit code"), await freshCode(secret, 0));
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening)/ })).toBeVisible();

    expect(problems).toEqual([]);
  });

  test("a password-only staff session cannot open console routes", async ({ page }) => {
    const { email } = await createAccount("admin");
    await signIn(page, email);
    await expect(page).toHaveURL(/\/mfa$/);
    await page.goto("/audit");
    await expect(page).toHaveURL(/\/mfa$/); // mfa_required sends them back to the authenticator step
  });
});
