import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { createLearner, grantAccess, publishContent } from "./accounts";

/**
 * Slice E8 evidence, not an assertion test (skipped unless AUDIT=1): how long a tap on each bottom-nav item takes on a
 * throttled phone (CPU x4, 150 ms latency, ~1.6 Mbit/s). For every link in the compact bottom nav, from a different page:
 *   routeMs - tap until the URL has changed (the new screen, or its loading skeleton, is on screen);
 *   fullMs  - tap until the loading skeleton is gone and the page heading is visible (full content).
 * Targets (warm server): routeMs under 300, fullMs under 2000. Three taps per item; the median is reported.
 */
test.skip(!process.env.AUDIT, "set AUDIT=1 to measure navigation timing");
const out = path.resolve(process.env.AUDIT_DIR ?? "audit-out");
const CSRF = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
const L = { email: "", password: "" };
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? null;

test.beforeAll(async () => {
  publishContent();
  Object.assign(L, await createLearner(`Timing ${Date.now().toString(36)}`));
  grantAccess(L.email);
  mkdirSync(out, { recursive: true });
});

test("time every bottom-nav tap on a throttled phone", async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(L.email);
  await page.getByLabel(/password/i).fill(L.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.request.post("/api/v1/academy/me/onboarding", { data: { plainReading: false, focusMinutes: 25, weeklySessionTarget: 3, experienceLevel: "some_experience" }, headers: CSRF });
  await page.goto("/learn/journal");
  await page.waitForLoadState("networkidle");

  const hrefs = await page.locator('nav[data-testid="bottom-nav"] a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });

  const results: Record<string, { routeMs: (number | null)[]; fullMs: (number | null)[]; routeMedian: number | null; fullMedian: number | null }> = {};
  for (const href of hrefs) {
    const r: { routeMs: (number | null)[]; fullMs: (number | null)[] } = { routeMs: [], fullMs: [] };
    for (let i = 0; i < 3; i++) {
      // start from a neutral page that is not the target, with the throttle already on (soft navigation, like a real tap)
      const from = href === "/learn/journal" ? "/learn/review" : "/learn/journal";
      await page.goto(from); await page.waitForLoadState("networkidle");
      const link = page.locator(`nav[data-testid="bottom-nav"] a[href="${href}"]`);
      const t0 = Date.now();
      await link.click();
      const route = page.waitForURL((u) => u.pathname === href, { timeout: 30_000 }).then(() => Date.now() - t0).catch(() => null);
      const full = (async () => {
        await page.waitForURL((u) => u.pathname === href, { timeout: 30_000 });
        await page.locator('[data-testid="route-skeleton"]').first().waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
        await page.locator("main h1").first().waitFor({ state: "visible", timeout: 30_000 });
        return Date.now() - t0;
      })().catch(() => null);
      r.routeMs.push(await route); r.fullMs.push(await full);
    }
    results[href] = { ...r, routeMedian: median(r.routeMs.filter((x): x is number => x !== null)), fullMedian: median(r.fullMs.filter((x): x is number => x !== null)) };
  }
  writeFileSync(path.join(out, `nav-timing-${process.env.TIMING_LABEL ?? "run"}.json`), JSON.stringify(results, null, 1));
  console.log("NAV TIMING (median ms, throttled phone)\n" + Object.entries(results).map(([h, v]) => `${h.padEnd(20)} route ${String(v.routeMedian).padStart(6)}  full ${String(v.fullMedian).padStart(6)}`).join("\n"));
});
