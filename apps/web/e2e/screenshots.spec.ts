import { test } from "@playwright/test";
import { signIn } from "./support";

// Not an assertion test: writes screenshots to SHOT_DIR (default .handoff-reference/academy/v3) when SHOTS=1.
test.skip(!process.env.SHOTS, "set SHOTS=1 to capture screenshots");
const dir = process.env.SHOT_DIR ?? "../../.handoff-reference/academy/v3";
const sizes = [[1440, 900, "1440"], [768, 1024, "768"], [390, 844, "390"]] as const;

for (const [w, h, tag] of sizes) {
  test(`screenshots at ${tag}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/"); await page.screenshot({ path: `${dir}/landing-${tag}.png`, fullPage: true });
    await page.goto("/request-access"); await page.screenshot({ path: `${dir}/request-access-${tag}.png`, fullPage: true });
    await signIn(page);
    for (const [route, name] of [["/learn", "dashboard"], ["/learn/plan", "session"], ["/learn/map", "roadmap"], ["/learn/review", "review"], ["/learn/journal", "journal"], ["/learn/method", "method"]] as const) {
      await page.goto(route); await page.waitForLoadState("networkidle"); await page.screenshot({ path: `${dir}/${name}-${tag}.png`, fullPage: true });
    }
  });
}
