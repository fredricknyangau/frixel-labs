import { expect, test, type Page } from "@playwright/test";
import { cancelOpenBlock, expectNoAxeViolations, signIn } from "./support";

const SIZES = { 360: 740, 390: 844, 768: 1024, 1024: 768, 1440: 900 } as const;
type W = keyof typeof SIZES;
const at = async (page: Page, w: W) => page.setViewportSize({ width: w, height: SIZES[w] });
const PAGES = ["/learn", "/learn/plan", "/learn/review", "/learn/map", "/learn/journal", "/learn/method"];
const sidebarWidth = (page: Page) => page.locator("#fx-sidebar").evaluate((e) => Math.round(e.getBoundingClientRect().width));
const clock = (t: string) => { const [m, s] = t.trim().split(":").map(Number); return m! * 60 + s!; };

test.describe.configure({ mode: "serial" });

for (const w of [1024, 1440] as const) {
  test(`${w}px: the sidebar toggle persists across reload and the server paints it (no flash)`, async ({ page }) => {
    await at(page, w); await signIn(page);
    await page.goto("/learn");
    if (await page.getByRole("button", { name: "Expand sidebar" }).count()) await page.getByRole("button", { name: "Expand sidebar" }).click(); // start from the full state
    await expect.poll(() => sidebarWidth(page)).toBe(248);
    const toggle = page.getByRole("button", { name: "Collapse sidebar" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAttribute("aria-controls", "fx-sidebar");
    await toggle.click();
    await expect.poll(() => sidebarWidth(page)).toBe(72);
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    // Rail: every link keeps its accessible name; the badge becomes a dot with screen-reader text.
    await expect(page.getByRole("navigation", { name: "Academy" }).getByRole("link", { name: "Roadmap" })).toBeVisible();
    await expect(page.getByText("Study partner")).toHaveCount(0);
    const cookies = await page.context().cookies();
    const c = cookies.find((k) => k.name === "fx_sidebar")!;
    expect(c.value).toBe("collapsed"); expect(c.sameSite).toBe("Lax"); expect(c.expires - Date.now() / 1000).toBeGreaterThan(300 * 86400);
    // First paint: the HTML the server sends already carries the state (compare the raw response, before any script runs).
    const html = await (await page.request.get("/learn")).text();
    expect(html).toContain('data-sidebar="collapsed"');
    await page.reload();
    expect(await sidebarWidth(page)).toBe(72);
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect.poll(() => sidebarWidth(page)).toBe(248);
    expect(await (await page.request.get("/learn")).text()).toContain('data-sidebar="full"');
  });
}

test("768px: a rail by default; the toggle opens a modal drawer that traps focus, closes on Esc and returns focus", async ({ page }) => {
  await at(page, 768); await signIn(page);
  expect(await sidebarWidth(page)).toBe(72);
  const toggle = page.getByRole("button", { name: "Expand sidebar" });
  await toggle.focus(); await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Academy navigation" });
  await expect(drawer).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden"); // body scroll locked
  for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true); }
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(toggle).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await toggle.click(); await expect(drawer).toBeVisible();
  await page.mouse.click(760, 600); // the backdrop
  await expect(drawer).toBeHidden();
});

for (const w of [360, 390] as const) {
  test(`${w}px: the bottom nav reaches every destination and the Me sheet works by keyboard`, async ({ page }) => {
    await at(page, w); await signIn(page); await cancelOpenBlock(page);
    const nav = page.getByTestId("bottom-nav");
    for (const [name, url] of [["Review", /\/learn\/review/], ["Path", /\/learn\/map/], ["Today", /\/learn$/]] as const) {
      await nav.getByRole("link", { name }).click(); await expect(page).toHaveURL(url);
      await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    }
    // Today also owns the session pages (the sidebar's "Today's session" lives under it).
    await page.goto("/learn/study");
    await expect(nav.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
    const more = nav.getByRole("button", { name: "Me" });
    await more.focus(); await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "Me" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Study partner")).toHaveCount(0);
    for (const label of ["Journal", "Method trial"]) await expect(sheet.getByRole("link", { name: label })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Send feedback" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
    for (let i = 0; i < 8; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true); }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden(); await expect(more).toBeFocused();
    await more.click(); await sheet.getByRole("link", { name: "Journal" }).click();
    await expect(page).toHaveURL(/\/learn\/journal/);
    // The nav hides while a text field has focus (the keyboard is probably open).
    await page.goto("/learn/plan");
    const goal = page.getByLabel("Goal for this session");
    await expect(goal).toBeVisible();
    await goal.focus();
    await expect(nav).toBeHidden();
    await page.locator("body").click({ position: { x: 5, y: 300 } }); await goal.blur();
    await expect(nav).toBeVisible();
  });
}

for (const w of [1440] as const) {
  test(`${w}px: hide/show session tools persists across reload`, async ({ page }) => {
    await at(page, w); await signIn(page); await page.goto("/learn/plan");
    const tools = page.getByRole("complementary", { name: "Session tools" });
    const btn = page.getByRole("button", { name: /^(Hide|Show) tools$/ });
    if (await btn.textContent() === "Show tools") await btn.click();
    await expect(tools).toBeVisible();
    await expect(page.getByRole("button", { name: "Hide tools" })).toHaveAttribute("aria-controls", "session-tools");
    await page.getByRole("button", { name: "Hide tools" }).click();
    await expect(tools).toBeHidden(); await expect(page.getByRole("button", { name: "Show tools" })).toHaveAttribute("aria-expanded", "false");
    await page.reload(); await expect(page.getByRole("button", { name: "Show tools" })).toBeVisible(); await expect(tools).toBeHidden();
    await page.getByRole("button", { name: "Show tools" }).click(); await expect(tools).toBeVisible();
  });
}

for (const w of [390, 1440] as const) {
  test(`${w}px: the timer chip shows the same time as the panel and pauses from the chip`, async ({ page }) => {
    await at(page, w); await signIn(page); await cancelOpenBlock(page);
    await page.goto("/learn/plan");
    await expect(page.getByTestId("timer-chip")).toHaveCount(0);
    await page.getByRole("button", { name: "Start focus block" }).click();
    const chip = page.getByTestId("timer-chip");
    await expect(chip).toBeVisible();
    await expect(chip.locator("[data-state=running]")).toBeVisible();
    if (w < 600) { await chip.getByRole("button", { name: /Open session tools/ }).click(); await expect(page.getByRole("dialog", { name: "Session tools" })).toBeVisible(); }
    const panelTime = async () => (await page.locator("[role=timer]").first().textContent())!;
    const chipTime = async () => (await page.getByTestId("chip-time").textContent())!;
    expect(Math.abs(clock(await chipTime()) - clock(await panelTime()))).toBeLessThanOrEqual(1);
    if (w < 600) { await page.keyboard.press("Escape"); }
    const box = await chip.boundingBox(); expect(box!.height).toBeGreaterThanOrEqual(44);
    await chip.getByRole("button", { name: "Pause timer" }).click();
    await expect(chip.locator("[data-state=paused]")).toBeVisible();
    await expect(chip.getByRole("button", { name: "Resume timer" })).toBeVisible();
    // Navigating elsewhere keeps the chip, and it links back to the session.
    await page.goto("/learn/review");
    await expect(page.getByTestId("timer-chip").locator("[data-state=paused]")).toBeVisible();
    await page.getByTestId("timer-chip").getByRole("button", { name: "Resume timer" }).click();
    await expect(page.getByTestId("timer-chip").locator("[data-state=running]")).toBeVisible();
    await cancelOpenBlock(page);
  });
}

for (const w of [360, 390, 768, 1024, 1440] as const) {
  test(`${w}px: no horizontal scroll, no focus hidden under the bars, and axe is clean on every learner page`, async ({ page }) => {
    test.setTimeout(240_000);
    await at(page, w); await signIn(page);
    for (const route of PAGES) {
      await page.goto(route); await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${route} @${w}: horizontal scroll`).toBe(true);
      await expectNoAxeViolations(page);
      // WCAG 2.4.11: tab through the page; the focused element is never fully hidden under the app bar or bottom nav.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      for (let i = 0; i < 70; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(async () => {
          // `html { scroll-behavior: smooth }`: let the focus scroll finish before measuring.
          let last = -1; for (let n = 0; n < 60 && scrollY !== last; n++) { last = scrollY; await new Promise((res) => setTimeout(res, 60)); }
          const el = document.activeElement as HTMLElement | null; if (!el || el === document.body) return null;
          if (el.closest("[data-learner-header],[data-testid=bottom-nav],#fx-sidebar")) return null; // the bars themselves
          const b = el.getBoundingClientRect(); if (b.width === 0 || b.height === 0) return null;
          // The band the page can actually show: below the app bar, above the bottom nav (when it is on screen).
          const bar = document.querySelector("[data-learner-header]")?.getBoundingClientRect().bottom ?? 0;
          const nav = document.querySelector("[data-testid=bottom-nav]:not([hidden])")?.getBoundingClientRect();
          const floor = nav && nav.height > 0 ? nav.top : innerHeight;
          const fixed = getComputedStyle(el).position === "fixed"; // e.g. the skip link: it floats above the bar on purpose
          const y0 = fixed ? b.top : Math.max(b.top, bar), y1 = fixed ? b.bottom : Math.min(b.bottom, floor);
          if (y1 - y0 < 1) return { ok: false, tag: el.tagName + " " + (el.textContent ?? "").slice(0, 30), y: Math.round(b.top) }; // fully behind a bar or off screen
          const x = Math.min(Math.max(b.left + b.width / 2, 0), innerWidth - 1), y = (y0 + y1) / 2;
          const top = document.elementFromPoint(x, y);
          return { ok: !!top && (el.contains(top) || top.contains(el)), tag: el.tagName + " " + (el.textContent ?? "").slice(0, 30), y: Math.round(b.top) };
        });
        if (r) expect(r.ok, `${route} @${w}: ${r.tag} at y=${r.y} is covered`).toBe(true);
      }
    }
  });
}
