import { expect, test } from "@playwright/test";
import { signIn } from "./support";

// Every internal link on the learner pages must land (200) without going through a redirect: links are built from lib/routes.ts,
// so a moved page can never leave a link that depends on a redirect to work. The study resolver is a redirect by design.
const SEEDS = ["/learn", "/learn/map", "/learn/review", "/learn/progress", "/learn/journal", "/learn/profile", "/learn/portfolio", "/learn/method"];
const RESOLVERS = new Set(["/learn/study"]);

test("no internal learner link 404s or goes through a redirect", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  const seen = new Set<string>();
  const bad: string[] = [];
  const queue = [...SEEDS];
  while (queue.length && seen.size < 60) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    await page.goto(path);
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => (a as HTMLAnchorElement).href));
    for (const h of hrefs) {
      const u = new URL(h);
      if (u.origin !== new URL(page.url()).origin || !u.pathname.startsWith("/learn") || RESOLVERS.has(u.pathname)) continue;
      const key = u.pathname + u.search;
      if (seen.has(key) || queue.includes(key)) continue;
      const res = await page.request.get(u.toString(), { maxRedirects: 0 });
      if (res.status() !== 200) bad.push(`${key} -> ${res.status()} (linked from ${path})`);
      else queue.push(key);
    }
  }
  expect(bad).toEqual([]);
});
