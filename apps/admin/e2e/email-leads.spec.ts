import { expect, test } from "@playwright/test";
import { submitAccessRequest, submitLead } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin } from "./support/session";

const unique = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

test.describe("messages (ADR-0023)", () => {
  test("the Messages page renders, a test email shows its result, and no address or payload is shown", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    await submitAccessRequest(`msg-${tag}@example.com`, undefined, `Msg ${tag}`);

    await page.getByRole("link", { name: "Messages" }).first().click();
    await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send test email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send test Telegram" })).toBeVisible();
    // the confirmation for the request above is listed with a masked recipient only
    await expect(page.getByRole("row").filter({ hasText: "Request received" }).first()).toContainText("m•••••@example.com");
    expect(await page.content()).not.toContain(`msg-${tag}@example.com`);

    await page.getByRole("button", { name: "Send test email" }).click();
    await expect(page.getByTestId("test-result")).toContainText("Test email sent");
    await page.getByRole("button", { name: "Send test Telegram" }).click();
    await expect(page.getByTestId("test-result")).toContainText(/Test Telegram sent|Telegram isn't set up/);
  });

  for (const vp of VIEWPORTS) {
    test(`Messages has no axe violations at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await signInAsNewAdmin(page);
      await page.goto("/messages");
      await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }

  test("approving a request says the invite was emailed, and Copy link stays", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const name = `Toast ${tag}`;
    await submitAccessRequest(`toast-${tag}@example.com`, undefined, name);
    await page.goto(`/academy/requests?search=${encodeURIComponent(name)}`);
    await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name: /Review request/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Invite emailed" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
  });
});

test.describe("website leads (ADR-0023)", () => {
  test("list, change status, reply by email reveals once (audited), addresses are masked", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const name = `Lead ${tag}`;
    await submitLead(`lead-${tag}@example.com`, name);

    await page.goto(`/site/leads?search=${encodeURIComponent(name)}`);
    await expect(page.getByRole("heading", { name: "Leads" })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row.getByText(/l•••••@example\.com/)).toBeVisible();
    expect(await page.content()).not.toContain(`lead-${tag}@example.com`);

    await row.getByRole("button", { name: /Open enquiry/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("An end-to-end test system.")).toBeVisible();
    await expect(drawer.getByTestId("email-value")).not.toContainText(`lead-${tag}`);

    await drawer.getByRole("button", { name: /Reply by email/ }).click();
    await expect(drawer.getByTestId("email-value")).toHaveText(`lead-${tag}@example.com`);

    await drawer.getByLabel("Status").selectOption("contacted");
    await drawer.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Lead updated." }).first()).toBeVisible();

    await page.goto(`/site/leads?status=contacted&search=${encodeURIComponent(name)}`);
    await expect(page.getByRole("row").filter({ hasText: name })).toBeVisible();
    await page.goto(`/audit?action=site.lead.email_revealed`);
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    expect(await page.content()).not.toContain(`lead-${tag}@example.com`);
  });

  for (const vp of VIEWPORTS) {
    test(`Leads has no axe violations at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await signInAsNewAdmin(page);
      await submitLead(`axe-${unique()}@example.com`, "Axe Lead");
      await page.goto("/site/leads");
      await expect(page.getByRole("heading", { name: "Leads" })).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }
});
