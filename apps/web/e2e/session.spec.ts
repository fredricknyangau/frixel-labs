import { expect, test } from "@playwright/test";
import { ageOpenBlock, cancelOpenBlock, needsDatabase, completeLessonsBefore, expectNoAxeViolations, makeReviewDue, signIn } from "./support";

test.describe.configure({ mode: "serial" });

test("a full study session on lesson 2.1: plan, focus, check (hint first), reflect, done with a clarity rating", async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(needsDatabase(), "needs E2E_DATABASE_URL to age the focus block (a block under a minute does not count); skips locally, fails in CI");
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await completeLessonsBefore(page, "instructions-a-model-cant-misread");
  await cancelOpenBlock(page);

  await page.goto("/learn/plan");
  await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByLabel("Goal for this session").fill("Turn a vague instruction into one I can check.");
  await page.getByRole("button", { name: /Read and annotate/ }).click();
  await expect(page.getByRole("button", { name: /Read and annotate/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("group", { name: "Focus block length" }).getByRole("button", { name: "25 min" }).click(); // the plan also has a "Planned session length" group with a 25 min preset
  await page.getByRole("button", { name: "Start focus block" }).click();

  // FOCUS: the timer runs on the server clock; the paged reader, notes and read aloud are available
  await expect(page.getByRole("heading", { level: 1, name: /Instructions a model can/ })).toBeVisible();
  await expect(page.getByRole("timer")).toHaveAttribute("aria-label", /Focus block, \d+ minutes/);
  await expect(page.getByText("RUNNING", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByText("PAUSED")).toBeVisible();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  // The paged reader replaces the old "Show summary" toggle. Every reading control lives in the Tools panel's Reading tab
  // (no floating toolbar): "Jump to takeaways" opens the last page, which holds the takeaways.
  await expect(page.getByText(/PAGE 1 OF \d+/)).toBeVisible();
  await page.getByRole("tab", { name: "Reading" }).click();
  await page.getByRole("button", { name: "Jump to takeaways" }).click();
  await expect(page.locator("#takeaways")).toBeVisible();
  await expect(page.locator("#takeaways")).toContainText("The model only has what you wrote");
  await page.getByRole("button", { name: /^Previous/ }).click();
  const hasSpeech = await page.evaluate(() => "speechSynthesis" in window);
  if (hasSpeech) await expect(page.locator("#session-tools").getByRole("button", { name: /^Listen to/ })).toBeVisible();
  else await expect(page.getByText(/does not support read-aloud/)).toBeVisible();
  await expect(page.getByRole("switch", { name: "Plain reading" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Pages" })).toHaveCount(0); // the outline is inside Reading, not a tab of its own
  await page.getByRole("tab", { name: "My notes" }).click(); // the session tools: Timer | Pages | My notes
  await page.getByLabel("Add a note").fill("Examples beat adjectives");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Examples beat adjectives")).toBeVisible();
  await expectNoAxeViolations(page);

  // FOCUS ends: the check is locked while the block runs. Age the block to 10 minutes and press "I'm done"; the screen unlocks from the server.
  const checkMe = page.getByRole("button", { name: "I’ve read it, check me" });
  await expect(checkMe).toBeDisabled();
  expect(ageOpenBlock(10, 900)).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: /I.m done/ }).click();
  await page.getByRole("button", { name: "Log and finish" }).click();
  await expect(checkMe).toBeEnabled();

  // CHECK: server-scored, hint-first. First attempt: pick a wrong option for every question.
  await checkMe.click();
  await expect(page.getByRole("heading", { level: 1, name: "Check yourself" })).toBeVisible();
  const groups = page.locator("fieldset");
  const n = await groups.count();
  expect(n).toBe(2);
  const wrong = [/Add .*please be concise/, /Mixed into the instructions/];
  for (let i = 0; i < n; i++) await groups.nth(i).getByLabel(wrong[i]!).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText(/Not yet: 0 of 2/)).toBeVisible();
  await expect(page.getByText("Hint:").first()).toBeVisible();
  await expect(page.getByText("Expected:")).toHaveCount(0); // the answer is NOT revealed after a first wrong attempt
  await page.getByRole("button", { name: "Try again" }).click();
  const right = [/State the contract/, /Inside clearly marked tags/];
  for (let i = 0; i < n; i++) await page.locator("fieldset").nth(i).getByLabel(right[i]!).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText(/Passed: 2 of 2/)).toBeVisible();

  // REFLECT + DONE
  await page.getByRole("button", { name: "Write my journal line" }).click();
  await page.getByLabel("What clicked today?").fill("A contract I can count.");
  await page.getByLabel("What’s still fuzzy?").fill("Where delimiters stop helping.");
  await page.getByLabel("I could explain this to someone.").check(); // Reflect: this is the lesson's "understood"
  await page.getByRole("button", { name: "Log this session" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Session logged/ })).toBeVisible();
  await expect(page.getByTestId("lesson-status")).toHaveText("Completed"); // viewed (Focus) + understood (Reflect) + quiz passed
  await expect(page.getByText("Read and annotate").first()).toBeVisible();
  await page.getByRole("button", { name: "4 of 5, Clear" }).click();
  await expect(page.getByText("Thanks. This goes to the Academy team.")).toBeVisible();
  await expect(page.getByRole("button", { name: "4 of 5, Clear" })).toHaveAttribute("aria-pressed", "true");
  await expectNoAxeViolations(page);
});

test("the dashboard shows the learner's real numbers after a session, and the review card is hint-first", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await page.goto("/learn");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Habari");
  await expect(page.getByText("YOUR NEXT STEP")).toBeVisible(); // one next step, not a menu (journey v2)
  await expect(page.getByRole("heading", { name: "Setup checklist" })).toHaveCount(0); // the stale Module 00 checklist is gone
  await expectNoAxeViolations(page);
  // Progress: the path and the learner's own numbers on their own page
  await page.getByRole("navigation", { name: "Dashboard pages" }).getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Your progress" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The path, one module at a time" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Focus minutes" })).toBeVisible();
  await expect(page.getByText("Too early to call")).toBeVisible(); // one session only: striped bars, no verdict
  await expectNoAxeViolations(page);
  // Journal: opened by the session just finished, showing the line just written
  await page.getByRole("navigation", { name: "Dashboard pages" }).getByRole("link", { name: /^Journal/ }).click();
  await expect(page.getByText("A contract I can count.")).toBeVisible();
  // Deleting is permanent: it asks first, names the day, and Cancel keeps the entry and returns focus to the Delete button.
  const del = page.getByRole("button", { name: /^Delete entry from/ }).first();
  await del.click();
  const dlg = page.getByRole("dialog", { name: "Delete journal entry" });
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText(/will be deleted for good/);
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByText("A contract I can count.")).toBeVisible();
  await expect(del).toBeFocused();
  await expectNoAxeViolations(page);
  await page.goto("/learn");

  if (!makeReviewDue()) test.info().annotations.push({ type: "skipped-part", description: "E2E_DATABASE_URL not set: review answering not exercised" });
  else {
    await page.reload();
    await page.getByRole("button", { name: /^Review \d+ questions?/ }).click();
    const first = page.locator("#review fieldset button").first();
    await first.click(); // the first answer is scored by the server; the box moves once
    const hint = page.getByText(/Hint:|Right\./).first();
    await expect(hint).toBeVisible();
    if (await page.getByText("Not this").count()) {
      await expect(page.getByRole("button", { name: "Show the answer" })).toBeVisible();
      await page.getByRole("button", { name: "Show the answer" }).click();
      await expect(page.getByRole("button", { name: /Next question|Finish review/ })).toBeVisible();
    } else await expect(page.getByRole("button", { name: /Next question|Finish review/ })).toBeVisible();
  }
});

test("keyboard only: the plan step is operable without a mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await cancelOpenBlock(page);
  await page.goto("/learn/plan");
  const goal = page.getByLabel("Goal for this session");
  await expect(goal).toBeVisible();
  await goal.focus();
  await page.keyboard.type("Keyboard goal");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /Read and annotate/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space"); // Listen
  await expect(page.getByRole("button", { name: /Listen/ })).toHaveAttribute("aria-pressed", "true");
  const stepNav = page.getByRole("navigation", { name: "Session steps" });
  await expect(stepNav.getByRole("button", { name: /Plan/ })).toHaveAttribute("aria-current", "step");
});

test("the custom focus length typed on the notebook page is visible ink, not paper-coloured text", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await cancelOpenBlock(page);
  await page.goto("/learn/plan");
  await expect(page.getByRole("heading", { level: 1, name: "Today’s plan" })).toBeVisible();
  const group = page.getByRole("group", { name: "Focus block length" });
  await group.getByRole("button", { name: "Custom" }).click();
  const field = group.getByRole("spinbutton");
  await field.fill("37");
  await expect(field).toHaveValue("37");
  const ratio = await field.evaluate((el) => {
    const cs = getComputedStyle(el);
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
    const [hi, lo] = [lum(rgb(cs.color)), lum(rgb(cs.backgroundColor))].sort((x, y) => y - x);
    return { ratio: (hi! + 0.05) / (lo! + 0.05), fill: cs.webkitTextFillColor, color: cs.color, caret: cs.caretColor, opacity: cs.opacity };
  });
  expect(ratio.ratio).toBeGreaterThanOrEqual(4.5); // WCAG AA for text
  expect(ratio.opacity).toBe("1");
  // The painted ink is the text colour (not transparent), and the caret is visible.
  expect(ratio.fill).toBe(ratio.color);
  expect(ratio.fill).not.toMatch(/rgba\([^)]*,\s*0\)|transparent/);
  expect(ratio.caret).not.toMatch(/rgba\([^)]*,\s*0\)|transparent/);
});
