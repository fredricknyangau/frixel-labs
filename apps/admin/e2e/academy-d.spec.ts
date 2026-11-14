import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { appAlert, signInAsNewAdmin, signInAsNewStaff } from "./support/session";
import { createAccount, createLearnerWithCommunityData, submitAccessRequest } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { freshCode } from "./support/totp";
import { fillCode } from "./support/fill";

/** Academy management, slice D: People, data export, erasure and the access-request CSV. */
const SHOTS = "e2e-screenshots";
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;

async function openPerson(page: Page, email: string) {
  await page.goto(`/people?q=${encodeURIComponent(email)}`);
  await page.getByRole("link", { name: "E2E learner" }).first().click();
  await expect(page.getByRole("heading", { name: "E2E learner", level: 1 })).toBeVisible();
}

test.describe("Academy slice D", () => {
  test("people: search, filter by role and open a person with their Academy footprint", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createLearnerWithCommunityData();
    await page.goto("/people");
    await expect(page.getByRole("heading", { name: "People", level: 1 })).toBeVisible();
    await page.getByLabel("Search name or email").fill(email.slice(0, 22));
    await page.getByLabel("Role").selectOption("learner");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/role=learner/);
    const row = page.getByRole("row").filter({ hasText: "E2E learner" }).first();
    await expect(row).toContainText("•••••@example.com");
    await expect(row).toContainText("academy");
    await row.getByRole("link", { name: "E2E learner" }).click();
    await expect(page.getByRole("heading", { name: "Frixel Academy" })).toBeVisible();
    await expect(page.getByRole("term").filter({ hasText: "Portfolio" })).toBeVisible();
    await page.goto("/people?q=zzzz-nobody-has-this-name");
    await expect(page.getByText("No results matching current filters")).toBeVisible();
  });

  test("export data downloads the learner record as JSON, without private study data", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createLearnerWithCommunityData();
    await openPerson(page, email);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export data" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^frixel-export-[0-9a-f-]{36}-\d{4}-\d{2}-\d{2}\.json$/);
    const doc = JSON.parse(readFileSync((await download.path())!, "utf8")) as Record<string, unknown>;
    expect((doc.profile as { email: string }).email).toBe(email);
    expect(Array.isArray(doc.pilot_feedback)).toBe(true);
    expect(Object.keys(doc)).not.toContain("private");
    await expect(page.getByText("Export downloaded and logged.")).toBeVisible();
  });

  test("erase: needs the typed email and a code, then the account is anonymised and the audit log says so", async ({ page }) => {
    const { secret } = await signInAsNewAdmin(page);
    const { email } = await createLearnerWithCommunityData();
    await openPerson(page, email);
    await page.getByRole("button", { name: "Reveal · logged" }).click();
    await expect(page.getByTestId("email-value")).toHaveText(email);

    await page.getByRole("button", { name: "Erase personal data…" }).click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: "Erase personal data" });
    await expect(confirm).toBeDisabled();
    await fillCode(dialog.getByLabel(/Reason/), "Data deletion request received by email"); // verified: a fill before hydration is swallowed
    await fillCode(dialog.getByLabel("Type the person's email address to confirm"), email);
    await expect(confirm).toBeDisabled(); // still needs the authenticator code
    await expectNoAxeViolations(page);
    await fillCode(dialog.getByLabel(/authenticator code/i), await freshCode(secret, 1));
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText("Personal data erased.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Erased learner", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Erase personal data…" })).toHaveCount(0);
    await expect(page.getByText("This person has been erased.")).toBeVisible();

    await page.goto("/audit?action=platform.dsar.erased");
    await expect(page.getByRole("cell", { name: "Data deletion request received by email" }).first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText(email);
  });

  test("erase: a wrong email is refused with a clear message and nothing is erased", async ({ page }) => {
    const { secret } = await signInAsNewAdmin(page);
    const { email } = await createLearnerWithCommunityData();
    await openPerson(page, email);
    await page.getByRole("button", { name: "Erase personal data…" }).click();
    const dialog = page.getByRole("dialog");
    await fillCode(dialog.getByLabel(/Reason/), "Testing a wrong address");
    await fillCode(dialog.getByLabel("Type the person's email address to confirm"), "someone-else@example.com");
    await fillCode(dialog.getByLabel(/authenticator code/i), await freshCode(secret, 1));
    await dialog.getByRole("button", { name: "Erase personal data" }).click();
    await expect(dialog).toContainText("That is not this person's email address.");
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.getByRole("heading", { name: "E2E learner", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Erase personal data…" })).toBeVisible();
  });

  test("staff and your own account have no erase action", async ({ page }) => {
    const { email: adminEmail } = await signInAsNewAdmin(page);
    await createAccount("instructor");
    await page.goto("/people?role=instructor");
    await page.getByRole("row").filter({ hasText: "E2E instructor" }).first().getByRole("link", { name: "E2E instructor" }).click();
    await expect(page.getByText("This is a staff account: it cannot be erased here.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Erase personal data…" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Export data" })).toBeVisible();

    await page.goto(`/people?q=${encodeURIComponent(adminEmail.slice(0, 24))}`);
    await page.getByRole("link", { name: "E2E admin" }).first().click();
    await expect(page.getByText("This is your own account.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Erase personal data…" })).toHaveCount(0);
  });

  test("requests: Export CSV is masked by default and includes full emails only when ticked", async ({ page }) => {
    await signInAsNewAdmin(page);
    const email = `csv-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    await submitAccessRequest(email, undefined, "Csv Applicant");
    await page.goto(`/academy/requests?status=all&search=${encodeURIComponent("csv applicant")}`);
    const form = page.getByRole("form", { name: "Export requests as CSV" });
    await expect(form.getByLabel("Include full emails")).not.toBeChecked();

    const [masked] = await Promise.all([page.waitForEvent("download"), form.getByRole("button", { name: "Export CSV" }).click()]);
    expect(masked.suggestedFilename()).toMatch(/^access-requests-\d{4}-\d{2}-\d{2}\.csv$/);
    const maskedText = readFileSync((await masked.path())!, "utf8");
    expect(maskedText.split("\n")[0]).toBe("created_at,name,email,course,experience_level,hours_per_week,device,motivation,status,decided_at");
    expect(maskedText).toContain("Csv Applicant");
    expect(maskedText).not.toContain(email);
    expect(maskedText).toContain("•••••@example.com");

    await form.getByLabel("Include full emails").check();
    const [full] = await Promise.all([page.waitForEvent("download"), form.getByRole("button", { name: "Export CSV" }).click()]);
    expect(readFileSync((await full.path())!, "utf8")).toContain(email);
  });

  test("instructor: no People link and the page refuses", async ({ page }) => {
    await signInAsNewStaff(page, "instructor");
    await page.goto("/academy");
    await expect(page.getByRole("link", { name: "People" })).toHaveCount(0);
    await page.goto("/people");
    await expect(page.getByText(/do not have access to people/i)).toBeVisible();
    await expect(appAlert(page).first()).toBeVisible();
  });

  for (const size of SIZES) {
    test(`axe and screenshots at ${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await signInAsNewAdmin(page);
      const { email } = await createLearnerWithCommunityData();
      mkdirSync(SHOTS, { recursive: true });
      await page.goto("/people");
      await expect(page.locator("main#main")).toBeVisible();
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${SHOTS}/d-people-${size.name}.png`, fullPage: true });
      await openPerson(page, email);
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${SHOTS}/d-person-${size.name}.png`, fullPage: true });
      await page.getByRole("button", { name: "Erase personal data…" }).click();
      await expectNoAxeViolations(page);
      await page.screenshot({ path: `${SHOTS}/d-erase-dialog-${size.name}.png` });
      await page.keyboard.press("Escape");
      await page.goto("/academy/requests");
      // Only the new export form is scanned: the requests table has an older aria-label problem (see RUNLOG, fix/admin-e2e-legacy).
      await expectNoAxeViolations(page, 'form[aria-label="Export requests as CSV"]');
      await page.screenshot({ path: `${SHOTS}/d-requests-export-${size.name}.png`, fullPage: true });
    });
  }
});
