import { expect, type Page } from "@playwright/test";
import { createAccount, issueEnrolmentCode, PASSWORD } from "./accounts";
import { freshCode } from "./totp";
import { fillCode } from "./fill";

/** Creates an admin, signs in through the real UI and enrols an authenticator. Returns the credentials. */
export async function signInAsNewAdmin(page: Page): Promise<{ email: string; secret: string }> {
  return signInAsNewStaff(page, "admin");
}

/** Same as above for any staff role (an instructor also has to enrol an authenticator first). */
export async function signInAsNewStaff(page: Page, role: "admin" | "instructor"): Promise<{ email: string; secret: string }> {
  const { email } = await createAccount(role);
  const enrolmentCode = issueEnrolmentCode(email); // the operator-issued code authorises the first enrolment (ADR-0019)
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/mfa$/);
  await page.getByLabel("Password").fill(PASSWORD);
  await fillCode(page.getByLabel("Enrolment code"), enrolmentCode);
  await page.getByRole("button", { name: "Continue" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await fillCode(page.getByLabel("6-digit code"), await freshCode(secret, -1));
  await page.getByRole("button", { name: "Verify and turn on" }).click();
  // Either the recovery codes appear or the app says the code was wrong. Fail fast and say which, instead of waiting 60 s for a screen that never comes.
  const stored = page.getByLabel("I have stored these codes somewhere safe");
  // The recovery-codes screen has its own info-tone alert (role=alert too), so a rejected code is the danger-tone one.
  const rejected = page.locator("p[role='alert'].text-danger");
  await expect(stored.or(rejected)).toBeVisible({ timeout: 10_000 });
  if (await rejected.isVisible()) throw new Error(`Authenticator code rejected during enrolment: ${(await rejected.textContent())?.trim()}`);
  await stored.check();
  await page.getByRole("button", { name: "Continue to the console" }).click();
  await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening)/ })).toBeVisible();
  return { email, secret };
}

/** The app's own alerts (Next also renders a role="alert" route announcer). */
export const appAlert = (page: Page) => page.locator("p[role='alert']");
