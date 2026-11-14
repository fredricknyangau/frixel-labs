import { expect, test } from "@playwright/test";
import { ageStepUp, createAccount, createLearnerWithSubmission } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { appAlert, signInAsNewAdmin } from "./support/session";
import { freshCode } from "./support/totp";
import { fillCode } from "./support/fill";

test.describe("learners, submissions, team and audit", () => {
  test("learners: search, grant and revoke access with a reason; progress visible; accessible", async ({ page }) => {
    await signInAsNewAdmin(page);
    const { email } = await createAccount("learner");

    await page.goto("/academy/learners");
    await expect(page.getByRole("heading", { name: "Learners" })).toBeVisible();
    await page.getByLabel("Search name or email").fill(email);
    await page.getByRole("button", { name: "Search", exact: true }).click(); // the shell also has a "Search or jump to…" button
    const row = page.getByRole("row").filter({ hasText: "E2E learner" }).first(); // the search narrowed the list to this email
    await expect(row.getByText("no access")).toBeVisible();
    await expectNoAxeViolations(page);

    await row.getByRole("link", { name: "E2E learner" }).click();
    await expect(page.getByRole("heading", { name: "E2E learner" })).toBeVisible();
    // ADR-0017: the page says what staff cannot see, and shows none of it.
    await expect(page.getByText(/not available to staff/)).toBeVisible();
    await expect(page.getByRole("heading", { name: /journal|reflection|notes/i })).toHaveCount(0);
    await expectNoAxeViolations(page);

    await page.getByRole("button", { name: "Grant access…" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Course").selectOption("build-with-ai-ship-it-properly");
    await dialog.getByRole("button", { name: "Grant access" }).click();
    await expect(dialog.getByText("Enter a reason")).toBeVisible();
    await dialog.getByLabel("Reason").fill("Enrolled after the intro call");
    await dialog.getByRole("button", { name: "Grant access" }).click();
    await expect(page.getByText(/build-with-ai-ship-it-properly/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Revoke access…" })).toBeEnabled();

    await page.getByRole("button", { name: "Revoke access…" }).click();
    await page.getByRole("dialog").getByLabel(/Reason/).fill("Paused at their request");
    await page.getByRole("dialog").getByRole("button", { name: "Revoke access", exact: true }).click();
    await page.getByRole("link", { name: "Progress" }).click();
    await expect(page.getByText("revoked", { exact: true })).toBeVisible();

    await page.goto("/audit?action=academy.access.revoked");
    await expect(page.getByRole("cell", { name: "Paused at their request" }).first()).toBeVisible();
  });

  test("a risky action asks for a fresh authenticator code, then succeeds and is audited", async ({ page }) => {
    const { email: adminEmail, secret } = await signInAsNewAdmin(page);
    // A unique name: every E2E account has the same masked email ("e•••••@example.com") and the dev database
    // accumulates them, so the team row can only be found by name.
    const name = `E2E mentor ${Date.now()}`;
    const { email } = await createAccount("learner", name);
    await page.goto(`/academy/learners?q=${encodeURIComponent(email)}`);
    await page.getByRole("link", { name }).click();

    ageStepUp(adminEmail); // the last code was entered 11 minutes ago
    await page.getByRole("button", { name: "Grant staff role…" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Role").selectOption("instructor");
    await dialog.getByLabel("Reason").fill("New mentor for the pilot cohort");
    await dialog.getByRole("button", { name: "Grant instructor" }).click();

    // Step-up is requested instead of failing.
    await expect(appAlert(page)).toContainText(/fresh code/i);
    await expect(dialog.getByLabel("Authenticator code")).toBeVisible();
    await expectNoAxeViolations(page);
    await fillCode(dialog.getByLabel("Authenticator code"), "000000");
    await dialog.getByRole("button", { name: "Grant instructor" }).click();
    await expect(appAlert(page)).toContainText(/not valid/i);
    await fillCode(dialog.getByLabel("Authenticator code"), await freshCode(secret, 1));
    await dialog.getByRole("button", { name: "Grant instructor" }).click();
    await expect(page.getByRole("button", { name: "Grant staff role…" })).toHaveCount(0); // now staff

    await page.goto("/team");
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row.getByText("learner, instructor")).toBeVisible();
    await expect(row.getByText("not set up")).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto("/audit?action=identity.role.granted");
    await expect(page.getByRole("cell", { name: "New mentor for the pilot cohort" }).first()).toBeVisible();
  });

  test("submissions: review with rubric scores and feedback, then record a defence", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = `${Date.now()}`; // the dev database keeps earlier runs' rows: make every locator unique
    const learner = await createLearnerWithSubmission(tag);
    const message = `Discovery notes from the E2E learner ${tag}.`;
    const feedback = `Name the target user and one measurable goal (${tag}).`;
    await page.goto("/academy/submissions");
    await expect(page.getByRole("heading", { name: "Submissions" })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: message });
    await expectNoAxeViolations(page);

    await row.getByRole("button", { name: /Review stage 1/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link", { name: "https://github.com/example/e2e" })).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Save review" }).click(); // nothing chosen yet
    await expect(appAlert(page)).toBeVisible();
    await dialog.locator("select[id^='score-']").first().selectOption("3");
    await dialog.getByLabel("Request a revision").check();
    await dialog.getByLabel("Feedback for the learner").fill(feedback);
    await dialog.getByRole("button", { name: "Save review" }).click();
    await expect(page.getByRole("row").filter({ hasText: message })).toHaveCount(0);

    await page.goto("/academy/submissions?view=reviewed");
    await expect(page.getByText(feedback)).toBeVisible();

    await page.goto("/academy/submissions?view=projects");
    const project = page.getByRole("row").filter({ hasText: `E2E capstone project ${tag}` });
    await expectNoAxeViolations(page);
    await project.getByRole("button", { name: /Record defence/ }).click();
    const defence = page.getByRole("dialog");
    await defence.getByLabel("Questions asked (one per line)").fill("Why this schema?\nHow would you add an index?");
    await defence.getByLabel("Result of the change task").fill("Added the missing index and explained the trade-off.");
    await defence.getByRole("button", { name: "Record defence" }).click();
    await expect(page.getByRole("row").filter({ hasText: `E2E capstone project ${tag}` }).getByText("live: passed")).toBeVisible();

    await page.goto("/audit?action=academy.submission.reviewed");
    await expect(page.getByRole("cell", { name: feedback }).first()).toBeVisible();
    expect(learner.email).toContain("@example.com");
  });

  test("your sessions, team list and audit filters are usable and accessible", async ({ page }) => {
    await signInAsNewAdmin(page);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("this session")).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto("/team");
    await expect(page.getByRole("heading", { name: "Team & access" })).toBeVisible();
    await expect(page.getByText("enrolled").first()).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto("/audit");
    await page.getByLabel("Action").fill("identity.mfa.enrolled");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/action=identity\.mfa\.enrolled/);
    await expect(page.getByRole("cell", { name: "identity.mfa.enrolled" }).first()).toBeVisible();
    await page.getByLabel("Action").fill("no.such.action");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByText("No results matching current filters")).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
