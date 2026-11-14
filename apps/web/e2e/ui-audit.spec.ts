import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";
import { createLearner, grantAccess, publishContent, seedCapstone } from "./accounts";
import { completeSessionsFor } from "./support";

/**
 * Slice E4 audit evidence, not an assertion test (skipped unless AUDIT=1; the CI audit job sets it). It signs in a seeded
 * learner and, for every learner page at 360, 390, 768, 1024 and 1440 in cream, graph and Plain reading, writes a screenshot
 * and a metrics record (overflow, heading sizes, page container, card shapes, small tap targets, fonts) to AUDIT_DIR.
 * The company-site homepage is captured at 390 and 1440 so a before/after comparison can prove (site) did not change.
 *
 * Screenshots never catch the NotebookPage opening animation mid-swing: the capture runs with reduced motion emulated and
 * with `animations: "disabled"`. One deliberate frame (`journal-swing-250ms.png`, 1440, cream) is taken about 250 ms after load
 * with motion allowed, so the swing can be seen. Lesson pages 2 and the last page (with the quiz) are captured by turning the pages.
 */
test.skip(!process.env.AUDIT, "set AUDIT=1 to capture the UI audit");
const out = path.resolve(process.env.AUDIT_DIR ?? "audit-out");
const CSRF = { "X-Frixel-Request": "1", Origin: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000" };
const WIDTHS = [360, 390, 768, 1024, 1440] as const;
const HEIGHT: Record<number, number> = { 360: 740, 390: 844, 768: 1024, 1024: 768, 1440: 900 };
const THEMES = [["cream", { paperTheme: "cream", plainReading: false }], ["graph", { paperTheme: "graph", plainReading: false }], ["plain", { paperTheme: "cream", plainReading: true }]] as const;
const L = { email: "", password: "" };

test.beforeAll(async () => {
  publishContent(); seedCapstone();
  const a = await createLearner(`Audit ${Date.now().toString(36)}`);
  Object.assign(L, a);
  grantAccess(L.email);
  completeSessionsFor(L.email); // the Journal opens after a first completed session (needs E2E_DATABASE_URL; harmless without it)
  mkdirSync(path.join(out, "shots"), { recursive: true });
});

async function measure(page: Page) {
  return page.evaluate(() => {
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const sizes = (sel: string) => [...document.querySelectorAll(sel)].filter(vis).map((e) => { const s = getComputedStyle(e); return `${s.fontSize}/${s.fontWeight}`; });
    const main = document.querySelector("main");
    const ms = main ? getComputedStyle(main) : null;
    const cards = new Set<string>();
    for (const e of document.querySelectorAll("main [class*='rounded-xl'][class*='border'], main section[class*='rounded']")) {
      if (!vis(e)) continue; const s = getComputedStyle(e);
      cards.add(`radius ${s.borderRadius} · pad ${s.paddingTop}/${s.paddingLeft} · border ${s.borderTopColor}`);
    }
    const small: string[] = [];
    for (const e of document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]")) {
      if (!vis(e)) continue; const r = e.getBoundingClientRect();
      if (r.height < 44 || r.width < 44) small.push(`${e.tagName.toLowerCase()} "${(e.textContent || (e as HTMLInputElement).value || e.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const fonts = new Set([...document.querySelectorAll("main h1, main p, main button")].filter(vis).map((e) => getComputedStyle(e).fontFamily.split(",")[0]!.trim()));
    const tiny = [...document.querySelectorAll("main *")].filter((e) => e.children.length === 0 && e.textContent?.trim() && vis(e) && parseFloat(getComputedStyle(e).fontSize) < 11).length;
    return {
      overflowX: (document.scrollingElement?.scrollWidth ?? 0) - window.innerWidth,
      h1: sizes("main h1"), h2: [...new Set(sizes("main h2"))], h3: [...new Set(sizes("main h3"))],
      container: ms ? { width: Math.round(main!.getBoundingClientRect().width), paddingLeft: ms.paddingLeft, maxWidth: ms.maxWidth } : null,
      notebookTextWidth: (() => { const n = document.querySelector(".notebook-page"); if (!n) return null; const s = getComputedStyle(n); return Math.round(n.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)); })(),
      cards: [...cards], smallTargets: small.slice(0, 12), smallTargetCount: small.length, fonts: [...fonts], tinyTextCount: tiny,
    };
  });
}

test("capture every learner page", async ({ page, browser }) => {
  test.setTimeout(30 * 60_000);
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(L.email);
  await page.getByLabel(/password/i).fill(L.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.request.post("/api/v1/academy/me/onboarding", { data: { plainReading: false, focusMinutes: 25, weeklySessionTarget: 3, experienceLevel: "some_experience" }, headers: CSRF });
  const map = await (await page.request.get("/api/v1/academy/me/paths/build-with-ai/map")).json() as { capstone: { slug: string } | null; courses: { slug: string; lessons: { slug: string }[] }[] };
  const course = map.courses.find((c) => c.lessons.length > 0);
  const pages: [string, string][] = [["dashboard", "/learn"], ["progress", "/learn/progress"], ["study", "/learn/study"], ["plan", "/learn/plan"], ["review", "/learn/review"], ["map", "/learn/map"], ["journal", "/learn/journal"], ["method", "/learn/method"],
    ["portfolio", "/learn/portfolio"], ["profile", "/learn/profile"], ["start", "/learn/start"], ["welcome", "/learn/welcome"], ["guide", "/learn/guides/postgresql-nodejs-ubuntu-24-04"]];
  if (course) pages.push(["course", `/learn/courses/${course.slug}`], ["lesson", `/learn/courses/${course.slug}/${course.lessons[0]!.slug}`]);
  if (map.capstone) pages.push(["capstone", `/learn/capstone/${map.capstone.slug}`]);

  const metrics: Record<string, unknown> = {};
  await page.emulateMedia({ reducedMotion: "reduce" });
  const shot = (file: string, fullPage = true) => page.screenshot({ path: path.join(out, "shots", file), fullPage, animations: "disabled" });
  const lessonHref = course ? `/learn/courses/${course.slug}/${course.lessons[0]!.slug}` : null;
  for (const [themeName, prefs] of THEMES) {
    await page.request.fetch("/api/v1/academy/me/preferences", { method: "PATCH", data: prefs, headers: CSRF });
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: HEIGHT[w]! });
      for (const [name, href] of pages) {
        await page.evaluate(() => { try { localStorage.clear(); } catch { /* storage off */ } }); // the lesson remembers its page; start every capture on page 1
        await page.goto(href);
        await page.waitForLoadState("networkidle");
        const key = `${name}-${w}-${themeName}`;
        metrics[key] = await measure(page);
        await shot(`${key}.png`);
      }
      if (lessonHref) { // page 2, then the last page with the quiz and the finish checklist
        await page.evaluate(() => { try { localStorage.clear(); } catch { /* storage off */ } });
        await page.goto(lessonHref);
        await page.waitForLoadState("networkidle");
        const next = page.getByRole("button", { name: /^Next:/ });
        if (await next.count()) {
          await next.click(); await page.waitForTimeout(400);
          await shot(`lesson-page2-${w}-${themeName}.png`);
          for (let i = 0; i < 30 && (await page.getByRole("button", { name: /^Next:/ }).count()); i++) { await page.getByRole("button", { name: /^Next:/ }).click(); await page.waitForTimeout(300); }
          await page.waitForTimeout(300);
          metrics[`lesson-last-${w}-${themeName}`] = await measure(page);
          await shot(`lesson-last-${w}-${themeName}.png`);
        }
      }
    }
  }
  writeFileSync(path.join(out, "metrics.json"), JSON.stringify(metrics, null, 1));

  // One deliberate frame of the opening animation: Journal, cream, 1440, about 250 ms after load, with motion allowed.
  await page.request.fetch("/api/v1/academy/me/preferences", { method: "PATCH", data: { paperTheme: "cream", plainReading: false }, headers: CSRF });
  await page.setViewportSize({ width: 1440, height: HEIGHT[1440]! });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/learn/journal", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, "journal-swing-250ms.png"), fullPage: false });
  await page.emulateMedia({ reducedMotion: "reduce" });

  // The company site, signed out, for the before/after comparison (identical bytes mean (site) did not change).
  const anon = await browser.newContext();
  const home = await anon.newPage();
  for (const w of [390, 1440]) {
    await home.setViewportSize({ width: w, height: HEIGHT[w]! });
    await home.goto("/");
    await home.waitForLoadState("networkidle");
    await home.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
    await home.screenshot({ path: path.join(out, `site-home-${w}.png`), fullPage: true, animations: "disabled" });
  }
  // Signed-out pages: Login, and the landing hero (the example notebook page).
  await home.emulateMedia({ reducedMotion: "reduce" });
  for (const w of [390, 1440]) {
    await home.setViewportSize({ width: w, height: HEIGHT[w]! });
    await home.goto("/login");
    await home.waitForLoadState("networkidle");
    await home.screenshot({ path: path.join(out, `login-${w}.png`), fullPage: true, animations: "disabled" });
    await home.goto("/");
    await home.waitForLoadState("networkidle");
    let hero = home.getByRole("img", { name: /Example of a study session/ });
    if (!(await hero.count())) { await home.goto("/academy"); await home.waitForLoadState("networkidle"); hero = home.getByRole("img", { name: /Example of a study session/ }); }
    if (await hero.count()) await hero.first().screenshot({ path: path.join(out, `landing-hero-${w}.png`), animations: "disabled" });
  }
  await anon.close();
});
