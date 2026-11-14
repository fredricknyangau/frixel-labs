import { expect, test } from "@playwright/test";
import { acceptInviteLink, submitAccessRequest } from "./support/accounts";
import { expectNoAxeViolations } from "./support/axe";
import { appAlert, signInAsNewAdmin } from "./support/session";

const unique = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

test.describe("academy onboarding", () => {
  test("approve a request in the drawer: link shown once, reason recorded, masked email only, accessible", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const name = `Applicant ${tag}`;
    await submitAccessRequest(`applicant-${tag}@example.com`, "build-with-ai-ship-it-properly", name);

    await page.goto("/");
    await expect(page.getByRole("link", { name: /access requests/i }).first()).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto(`/academy/requests?search=${encodeURIComponent(name)}`);
    await expect(page.getByRole("heading", { name: "Access requests" })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row.getByText(/•••••@example\.com/)).toBeVisible(); // masked in the list
    expect(await page.content()).not.toContain(`applicant-${tag}@example.com`);
    await expectNoAxeViolations(page);

    await row.getByRole("button", { name: /Review request/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByRole("heading", { name })).toBeVisible();
    await expect(page).toHaveURL(/review=/);
    await expectNoAxeViolations(page);
    await expect(drawer.getByLabel("Course the invite grants")).toHaveValue("build-with-ai-ship-it-properly");
    await drawer.getByRole("button", { name: "Approve", exact: true }).click();

    // The link is shown once.
    const linkField = page.getByLabel("Invite link", { exact: true });
    await expect(linkField).toBeVisible();
    const link = await linkField.inputValue();
    expect(link).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
    await page.getByRole("button", { name: "Done" }).click();

    await page.goto(`/academy/requests?status=decided&search=${encodeURIComponent(name)}`);
    const decided = page.getByRole("row").filter({ hasText: name });
    await expect(decided.getByText("approved", { exact: true })).toBeVisible();
    expect(await page.content()).not.toContain(link.split("/invite/")[1]);
    await expectNoAxeViolations(page);

    expect(await acceptInviteLink(link)).toBe(201);
    expect(await acceptInviteLink(link)).toBe(404);
  });

  test("batch: approve selected requests; reject needs a reason; search href opens the drawer", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const names = [`Batch A ${tag}`, `Batch B ${tag}`];
    for (const [i, n] of names.entries()) await submitAccessRequest(`batch-${i}-${tag}@example.com`, undefined, n);

    await page.goto(`/academy/requests?search=${encodeURIComponent(`Batch `)}`);
    for (const n of names) await page.getByRole("row").filter({ hasText: n }).getByRole("checkbox").check();
    await expect(page.getByText(/2 selected/)).toBeVisible();

    // Reject needs a reason: the confirm button stays disabled until one is typed.
    await page.getByRole("button", { name: "Reject…" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Reject", exact: true })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Approve 2" }).click();
    await expect(page.getByText(/2 approved/)).toBeVisible();
    await expect(page.getByText("Invite links · shown once")).toBeVisible();

    // The search href shape from the API opens the drawer for that request.
    const id = await page.evaluate(async (n) => {
      const res = await fetch(`/api/v1/admin/access-requests?status=all&search=${encodeURIComponent(n)}`);
      return ((await res.json()) as { items: { id: string }[] }).items[0].id;
    }, names[0]);
    await page.goto(`/academy/requests?review=${id}&status=all`);
    await expect(page.getByRole("dialog").getByRole("heading", { name: names[0] })).toBeVisible();
  });

  test("a second decision on the same request is refused with a clear message", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const name = `Race ${tag}`;
    await submitAccessRequest(`race-${tag}@example.com`, undefined, name);
    await page.goto(`/academy/requests?search=${encodeURIComponent(name)}`);
    await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name: /Review request/ }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("button", { name: "Reject…" }).click();

    // Meanwhile another admin decides it through the API.
    const id = await page.evaluate(async (n) => {
      const res = await fetch(`/api/v1/admin/access-requests?status=pending&search=${encodeURIComponent(n)}`);
      return ((await res.json()) as { items: { id: string }[] }).items[0].id;
    }, name);
    const first = await page.evaluate(async (requestId) => {
      const res = await fetch(`/api/v1/admin/access-requests/${requestId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Frixel-Request": "1" },
        body: JSON.stringify({ decision: "reject", reason: "Decided elsewhere" }),
      });
      return res.status;
    }, id);
    expect(first).toBe(200);

    const confirm = page.getByRole("dialog").last();
    await confirm.getByLabel(/Reason/).fill("Too late");
    await confirm.getByRole("button", { name: "Reject request" }).click();
    await expect(confirm.getByRole("alert")).toContainText(/already decided/i);
    await expectNoAxeViolations(page);
  });

  test("invites: create (with course), duplicate refused, reissue, revoke; links shown once", async ({ page }) => {
    await signInAsNewAdmin(page);
    const email = `walkin-${unique()}@example.com`;
    await page.goto("/academy/invites");
    await expect(page.getByRole("heading", { name: "Invites" })).toBeVisible();
    await expectNoAxeViolations(page);

    const create = async (reason: string) => {
      await page.getByRole("button", { name: "New invite" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Email").fill(email);
      await dialog.getByLabel("Course the invite grants").selectOption("build-with-ai-ship-it-properly");
      await dialog.getByLabel("Reason").fill(reason);
      await dialog.getByRole("button", { name: "Create invite" }).click();
      return dialog;
    };

    let dialog = await create("Walk-in at the meetup");
    const first = await dialog.getByLabel("Invite link", { exact: true }).inputValue();
    expect(first).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/);
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Done" }).click();
    const masked = `${email[0]}•••••@example.com`;
    const row = page.getByRole("row").filter({ hasText: masked }).first();
    await expect(row.getByText("open", { exact: true })).toBeVisible();
    await expect(row.getByText("build-with-ai-ship-it-properly")).toBeVisible();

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
    const second = await dialog.getByLabel("Invite link", { exact: true }).inputValue();
    expect(second).not.toBe(first);
    await dialog.getByRole("button", { name: "Done" }).click();
    expect(await acceptInviteLink(first)).toBe(404);

    // Revoke the new one: it can no longer be accepted.
    await page.getByRole("row").filter({ hasText: masked, has: page.getByText("open", { exact: true }) }).getByRole("button", { name: /Revoke invite/ }).click();
    dialog = page.getByRole("dialog");
    await expectNoAxeViolations(page);
    await dialog.getByLabel("Reason").fill("Changed our mind");
    await dialog.getByRole("button", { name: "Revoke invite" }).click();
    // Wait for the revoke to COMPLETE (dialog closes after the API answered and the list refreshed);
    // navigating away earlier could cancel the in-flight request.
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: masked, has: page.getByText("open", { exact: true }) })).toHaveCount(0);
    expect(await acceptInviteLink(second)).toBe(404);
  });

  test("the audit log shows each action as a sentence with its reason", async ({ page }) => {
    await signInAsNewAdmin(page);
    const tag = unique();
    const name = `Audited ${tag}`;
    await submitAccessRequest(`audited-${tag}@example.com`, undefined, name);
    await page.goto(`/academy/requests?search=${encodeURIComponent(name)}`);
    await page.getByRole("row").filter({ hasText: name }).getByRole("button", { name: /Review request/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Reject…" }).click();
    const confirm = page.getByRole("dialog").last();
    await confirm.getByLabel(/Reason/).fill("Audit trail check");
    await confirm.getByRole("button", { name: "Reject request" }).click();
    await expect(confirm).toBeHidden();
    await page.goto("/audit?area=academy&action=academy.request.rejected");
    await expect(page.getByText(`rejected the request from ${name}`).first()).toBeVisible();
    await expect(page.getByText("Reason: Audit trail check").first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
