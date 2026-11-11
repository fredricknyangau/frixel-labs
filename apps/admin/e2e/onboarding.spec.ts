import { expect, test } from "@playwright/test";
import { acceptInviteLink, submitAccessRequest } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { appAlert, signInAsNewAdmin } from "./support/session";

const unique = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

test.describe("academy onboarding", () => {
  test("approve a request: reason required, link shown once, course chosen, accessible at every step", async ({ page }) => {
    await signInAsNewAdmin(page);
    const email = `applicant-${unique()}@example.com`;
    await submitAccessRequest(email, "prompt-engineering-pilot");

    // Home attention row links to the request list.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /access requests/i }).first()).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto("/access-requests");
    await expect(page.getByRole("heading", { name: "Access requests" })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: email });
    await expectNoAxeViolations(page);

    // Review dialog.
    await row.getByRole("button", { name: /Review request/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: /Request from E2E Applicant/ })).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Approve…" }).click();

    // The course the applicant asked for is preselected; a reason is mandatory.
    await expect(dialog.getByLabel("Course the invite grants")).toHaveValue("prompt-engineering-pilot");
    await dialog.getByRole("button", { name: "Approve and create invite" }).click();
    await expect(dialog.getByText("Enter a reason")).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByLabel("Reason").fill("Good fit for the pilot cohort");
    await dialog.getByRole("button", { name: "Approve and create invite" }).click();

    // The link is shown once.
    const linkField = dialog.getByLabel("Invite link");
    await expect(linkField).toBeVisible();
    const link = await linkField.inputValue();
    expect(link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Done" }).click();

    // Decided: gone from pending, present under approved, and no token anywhere on the page.
    await expect(page.getByRole("row").filter({ hasText: email })).toHaveCount(0);
    await page.goto("/access-requests?status=approved");
    const approved = page.getByRole("row").filter({ hasText: email });
    await expect(approved.getByText("approved", { exact: true })).toBeVisible();
    await expect(approved.getByText("Good fit for the pilot cohort")).toBeVisible();
    expect(await page.content()).not.toContain(link.split("/invite/")[1]);
    await expectNoAxeViolations(page);

    // The link really works (accepted once, then dead).
    expect(await acceptInviteLink(link)).toBe(201);
    expect(await acceptInviteLink(link)).toBe(404);
  });

  test("a second decision on the same request is refused with a clear message", async ({ page, context }) => {
    await signInAsNewAdmin(page);
    const email = `race-${unique()}@example.com`;
    await submitAccessRequest(email);
    await page.goto("/access-requests");
    const row = page.getByRole("row").filter({ hasText: email });
    await row.getByRole("button", { name: /Review request/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reject…" }).click();

    // Meanwhile another admin (same browser session is enough for the test) decides it through the API.
    const cookie = (await context.cookies()).find((c) => c.name === "frixel_session")!;
    const id = await page.evaluate(async (target) => {
      const res = await fetch("/api/v1/admin/access-requests?status=pending&limit=100");
      const body = (await res.json()) as { items: { id: string; email: string }[] };
      return body.items.find((r) => r.email === target)!.id;
    }, email);
    expect(cookie.value.length).toBeGreaterThan(10);
    const first = await page.evaluate(async (requestId) => {
      const res = await fetch(`/api/v1/admin/access-requests/${requestId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Frixel-Request": "1" },
        body: JSON.stringify({ decision: "reject", reason: "Decided elsewhere" }),
      });
      return res.status;
    }, id);
    expect(first).toBe(200);

    await dialog.getByLabel("Reason").fill("Too late");
    await dialog.getByRole("button", { name: "Reject request" }).click();
    await expect(appAlert(page)).toContainText(/already been decided/i);
    await expectNoAxeViolations(page);
  });

  test("invites: create (with course), duplicate refused, reissue, revoke; links shown once", async ({ page }) => {
    await signInAsNewAdmin(page);
    const email = `walkin-${unique()}@example.com`;
    await page.goto("/invites");
    await expect(page.getByRole("heading", { name: "Invites" })).toBeVisible();
    await expectNoAxeViolations(page);

    const create = async (reason: string) => {
      await page.getByRole("button", { name: "New invite" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Email").fill(email);
      await dialog.getByLabel("Course the invite grants").selectOption("prompt-engineering-pilot");
      await dialog.getByLabel("Reason").fill(reason);
      await dialog.getByRole("button", { name: "Create invite" }).click();
      return dialog;
    };

    let dialog = await create("Walk-in at the meetup");
    const first = await dialog.getByLabel("Invite link").inputValue();
    expect(first).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Done" }).click();
    const row = page.getByRole("row").filter({ hasText: email });
    await expect(row.getByText("open", { exact: true })).toBeVisible();
    await expect(row.getByText("prompt-engineering-pilot")).toBeVisible();

    // A second open invite for the same email is refused with a clear message.
    dialog = await create("Again");
    await expect(appAlert(page)).toContainText(/open invite already exists/i);
    await dialog.getByRole("button", { name: "Create invite" }).waitFor();
    await page.keyboard.press("Escape");

    // Reissue: old link dies, new link works.
    await row.getByRole("button", { name: /Reissue invite/ }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Reason").fill("Link lost");
    await dialog.getByRole("button", { name: "Reissue invite" }).click();
    const second = await dialog.getByLabel("Invite link").inputValue();
    expect(second).not.toBe(first);
    await dialog.getByRole("button", { name: "Done" }).click();
    expect(await acceptInviteLink(first)).toBe(404);

    // Revoke the new one: it can no longer be accepted.
    await page.getByRole("row").filter({ hasText: email, has: page.getByText("open", { exact: true }) }).getByRole("button", { name: /Revoke invite/ }).click();
    dialog = page.getByRole("dialog");
    await expectNoAxeViolations(page);
    await dialog.getByLabel("Reason").fill("Changed our mind");
    await dialog.getByRole("button", { name: "Revoke invite" }).click();
    // Wait for the revoke to COMPLETE (dialog closes after the API answered and the list refreshed);
    // navigating away earlier could cancel the in-flight request.
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: email, has: page.getByText("open", { exact: true }) })).toHaveCount(0);
    expect(await acceptInviteLink(second)).toBe(404);
  });

  test("the audit log shows each action with its reason", async ({ page }) => {
    await signInAsNewAdmin(page);
    const email = `audited-${unique()}@example.com`;
    await submitAccessRequest(email);
    await page.goto("/access-requests");
    await page.getByRole("row").filter({ hasText: email }).getByRole("button", { name: /Review request/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reject…" }).click();
    await dialog.getByLabel("Reason").fill("Audit trail check");
    await dialog.getByRole("button", { name: "Reject request" }).click();
    await page.goto("/audit");
    await expect(page.getByRole("cell", { name: "academy.request.rejected" }).first()).toBeVisible();
    await expect(page.getByRole("cell", { name: "Audit trail check" }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
