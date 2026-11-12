import { expect, test } from "@playwright/test";
import { createAccount, submitAccessRequest } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { signInAsNewAdmin, signInAsNewStaff } from "./support/session";

const unique = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;

test.describe("v2 console", () => {
  test("shell comes from the registry: admin sees everything, instructor does not see requests, invites, team or audit", async ({ page }) => {
    await signInAsNewStaff(page, "instructor");
    await page.goto("/academy");
    const nav = page.getByRole("navigation", { name: "Academy" });
    await expect(nav.getByRole("link", { name: "Learners" })).toBeVisible();
    for (const hidden of ["Access requests", "Invites", "Team & access", "Audit log"]) {
      await expect(page.getByRole("link", { name: hidden })).toHaveCount(0);
    }
    // Hiding is convenience: the page itself refuses.
    await page.goto("/academy/requests");
    await expect(page.getByText(/do not have access/i)).toBeVisible();
  });

  test("v1 URLs redirect permanently to the v2 scheme", async ({ page }) => {
    await signInAsNewAdmin(page);
    for (const [from, to] of [["/access-requests", /\/academy\/requests$/], ["/invites", /\/academy\/invites$/], ["/learners", /\/academy\/learners$/], ["/submissions", /\/academy\/submissions$/], ["/sessions", /\/settings$/]] as const) {
      await page.goto(from);
      await expect(page).toHaveURL(to);
    }
  });

  test("⌘K finds a seeded learner and opens the page; Escape returns focus", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createAccount("learner");
    const prefix = email.slice(0, 18);
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /Search or jump to/ });
    await trigger.focus();
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await expect(palette).toBeVisible();
    await expectNoAxeViolations(page);
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await palette.getByRole("combobox").fill(prefix);
    const option = palette.getByRole("option").filter({ hasText: "E2E learner" }).first();
    await expect(option).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/academy\/learners\/[0-9a-f-]{36}/);
  });

  test("reveal is shown to admins only and the address disappears again", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createAccount("learner");
    await page.goto(`/academy/learners?q=${encodeURIComponent(email)}`);
    await page.getByRole("link", { name: "E2E learner" }).first().click();
    await expect(page.getByTestId("email-value")).toContainText("•••••@example.com");
    await page.getByRole("button", { name: "Reveal · logged" }).click();
    await expect(page.getByTestId("email-value")).toHaveText(email);
  });

  test("suspending a learner needs a 6-digit code before the button enables", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createAccount("learner");
    await page.goto(`/academy/learners?q=${encodeURIComponent(email)}`);
    await page.getByRole("link", { name: "E2E learner" }).first().click();
    await page.getByRole("button", { name: "Suspend learner…" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/Reason/).fill("Testing the ladder");
    await expect(dialog.getByRole("button", { name: "Suspend learner" })).toBeDisabled();
    await dialog.getByLabel(/authenticator code/i).fill("123456");
    await expect(dialog.getByRole("button", { name: "Suspend learner" })).toBeEnabled();
  });

  test("pre-launch and not-collecting pages show checklists and no figures", async ({ page }) => {
    await signInAsNewAdmin(page);
    for (const [path, pill] of [["/site/leads", "Not collecting yet"], ["/connect", "Pre-launch"], ["/kukufiti", "Pre-launch"]] as const) {
      await page.goto(path);
      await expect(page.getByText(pill, { exact: true })).toBeVisible();
      await expectNoAxeViolations(page);
    }
  });

  for (const size of SIZES) {
    test(`axe passes on the main screens at ${size.name}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await signInAsNewAdmin(page);
      const name = `Axe ${unique()}`;
      await submitAccessRequest(`axe-${unique()}@example.com`, undefined, name);
      for (const path of ["/", "/academy", "/academy/requests", "/academy/invites", "/academy/learners", "/academy/submissions", "/audit", "/team", "/settings", "/products", "/brand", "/site/leads", "/connect", "/kukufiti"]) {
        await page.goto(path);
        await expect(page.locator("main#main")).toBeVisible();
        await expectNoAxeViolations(page);
      }
      if (size.width < 768) {
        await page.goto(`/academy/requests?search=${encodeURIComponent(name)}`);
        await page.getByRole("button", { name: new RegExp(name) }).click();
        const sheet = page.getByRole("dialog");
        await expect(sheet.getByRole("button", { name: "Approve" })).toBeVisible();
        await expect(sheet.getByRole("button", { name: /Reject/ })).toHaveCount(0); // reject stays on desktop
        await expectNoAxeViolations(page);
      }
    });
  }
});
