import { expect, test, type Page } from "@playwright/test";
import { createAccount, PASSWORD } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin } from "./support/session";
import { freshCode } from "./support/totp";
import { fillCode } from "./support/fill";

/** Admin parity: issuing a staff enrolment code from the Team page (replaces the CLI's issue-staff-enrolment). */
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;

async function issueFor(page: Page, secret: string, name: string, reason: string) {
  await page.goto("/team");
  await page.getByRole("button", { name: `Enrolment code… for ${name}` }).click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "Issue code" });
  await expect(confirm).toBeDisabled(); // needs a reason and a fresh authenticator code
  await dialog.getByLabel(/Reason/).fill(reason);
  await expect(confirm).toBeDisabled();
  return { dialog, confirm, fill: async () => fillCode(dialog.getByLabel(/authenticator code/i), await freshCode(secret, 1)) };
}

test.describe("Admin parity: enrolment code", () => {
  test("issue a code, copy it once, and the new staff member can enrol with it", async ({ page, browser }) => {
    const { secret } = await signInAsNewAdmin(page);
    const name = `E2E Newhire ${Date.now()}`;
    const target = await createAccount("instructor", name);
    const { fill, confirm, dialog } = await issueFor(page, secret, name, "Joins the team on Monday");
    await expectNoAxeViolations(page, '[role="dialog"]');
    await fill();
    await confirm.click();

    const modal = page.locator("dialog[open]");
    await expect(modal.getByRole("heading", { name: `Enrolment code for ${name}` })).toBeVisible();
    const code = await modal.getByLabel("Enrolment code").inputValue();
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    await expect(modal.getByLabel("Enrolment code")).toHaveCSS("font-family", /mono/i);
    await expect(modal).toContainText("will not be shown again");
    await expect(modal).toContainText(/Expires .*Nairobi time/);
    await expect(modal.getByRole("button", { name: "Copy code" })).toBeVisible();
    await expectNoAxeViolations(page, "dialog[open]");
    await modal.getByRole("button", { name: "Done" }).click();
    await expect(modal).toBeHidden();
    await expect(dialog).toBeHidden();

    // Gone for good: not on the page after a reload, and the audit log names the action without the code.
    await page.reload();
    await expect(page.locator("body")).not.toContainText(code);
    await page.goto("/audit?action=identity.staff.enrolment_code_issued");
    await expect(page.getByRole("cell", { name: "Joins the team on Monday" }).first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText(code);

    // The code works: the new hire reaches the authenticator step with it.
    const hire = await (await browser.newContext()).newPage();
    await hire.goto("/sign-in");
    await hire.getByLabel("Email").fill(target.email);
    await hire.getByLabel("Password").fill(PASSWORD);
    await hire.getByRole("button", { name: "Continue" }).click();
    await expect(hire).toHaveURL(/\/mfa$/);
    await hire.getByLabel("Password").fill(PASSWORD);
    await fillCode(hire.getByLabel("Enrolment code"), code);
    await hire.getByRole("button", { name: "Continue" }).click();
    await expect(hire.getByTestId("totp-secret")).toBeVisible();
    await hire.context().close();
  });

  test("no action on your own row", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/team");
    const own = page.getByRole("row").filter({ hasText: "you" }).first();
    await expect(own).toBeVisible();
    await expect(own.getByRole("button", { name: /Enrolment code/ })).toHaveCount(0);
  });

  test("a wrong authenticator code is refused and nothing is issued; Cancel leaves no dialog", async ({ page }) => {
    const { secret } = await signInAsNewAdmin(page);
    const name = `E2E Wrongcode ${Date.now()}`;
    await createAccount("instructor", name);
    const { dialog, confirm } = await issueFor(page, secret, name, "Testing a wrong code");
    await fillCode(dialog.getByLabel(/authenticator code/i), "000000");
    await confirm.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });

  for (const size of SIZES) {
    test(`axe at ${size.name}: the confirm and result dialogs`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      const { secret } = await signInAsNewAdmin(page);
      const name = `E2E Axe${size.name} ${Date.now()}`;
      await createAccount("instructor", name);
      const { fill, confirm } = await issueFor(page, secret, name, "Accessibility check");
      await expectNoAxeViolations(page, '[role="dialog"]');
      await fill();
      await confirm.click();
      await expect(page.locator("dialog[open]").getByLabel("Enrolment code")).toBeVisible();
      await expectNoAxeViolations(page, "dialog[open]");
    });
  }
});
