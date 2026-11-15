import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/**
 * Guard (ratchet): learner route strings are built only in lib/routes.ts (and lib/legacy-redirects.ts, proxy.ts, tests).
 * LEGACY lists the files that still hold a `/learn/...` string today; it may only SHRINK. A new file, or a listed file
 * that no longer holds one, fails the test, so every migration PR removes its files from this list until it is empty.
 */
const ALLOWED = new Set(["src/lib/routes.ts", "src/lib/legacy-redirects.ts", "src/proxy.ts"]);
const LEGACY: string[] = [
  "src/app/(academy)/(learner)/layout.tsx",
  "src/app/(academy)/(learner)/learn/capstone/[slug]/loading.tsx",
  "src/app/(academy)/(learner)/learn/capstone/[slug]/page.tsx",
  "src/app/(academy)/(learner)/learn/courses/[course]/[lesson]/loading.tsx",
  "src/app/(academy)/(learner)/learn/courses/[course]/[lesson]/page.tsx",
  "src/app/(academy)/(learner)/learn/courses/[course]/loading.tsx",
  "src/app/(academy)/(learner)/learn/courses/[course]/page.tsx",
  "src/app/(academy)/(learner)/learn/guides/[slug]/loading.tsx",
  "src/app/(academy)/(learner)/learn/guides/[slug]/page.tsx",
  "src/app/(academy)/(learner)/learn/journal/loading.tsx",
  "src/app/(academy)/(learner)/learn/journal/page.tsx",
  "src/app/(academy)/(learner)/learn/loading.tsx",
  "src/app/(academy)/(learner)/learn/map/loading.tsx",
  "src/app/(academy)/(learner)/learn/map/page.tsx",
  "src/app/(academy)/(learner)/learn/method/loading.tsx",
  "src/app/(academy)/(learner)/learn/method/page.tsx",
  "src/app/(academy)/(learner)/learn/page.tsx",
  "src/app/(academy)/(learner)/learn/plan/loading.tsx",
  "src/app/(academy)/(learner)/learn/plan/page.tsx",
  "src/app/(academy)/(learner)/learn/portfolio/loading.tsx",
  "src/app/(academy)/(learner)/learn/portfolio/page.tsx",
  "src/app/(academy)/(learner)/learn/profile/loading.tsx",
  "src/app/(academy)/(learner)/learn/profile/page.tsx",
  "src/app/(academy)/(learner)/learn/progress/page.tsx",
  "src/app/(academy)/(learner)/learn/review/loading.tsx",
  "src/app/(academy)/(learner)/learn/review/page.tsx",
  "src/app/(academy)/(learner)/learn/session/new/loading.tsx",
  "src/app/(academy)/(learner)/learn/session/new/page.tsx",
  "src/app/(academy)/(learner)/learn/start/loading.tsx",
  "src/app/(academy)/(learner)/learn/start/page.tsx",
  "src/app/(academy)/(learner)/learn/study/loading.tsx",
  "src/app/(academy)/(learner)/learn/study/page.tsx",
  "src/app/(academy)/(learner)/learn/welcome/loading.tsx",
  "src/app/(academy)/(learner)/learn/welcome/page.tsx",
  "src/app/(academy)/(marketing)/academy/courses/[slug]/page.tsx",
  "src/app/(academy)/(marketing)/academy/page.tsx",
  "src/app/robots.ts",
  "src/components/academy/academy-header.tsx",
  "src/components/academy/listen-shortcut.tsx",
  "src/components/notebook/index.ts",
  "src/config/hosts.ts",
  "src/features/academy-site/demo-feedback.ts",
  "src/features/academy-site/feedback-demo.tsx",
  "src/features/auth/signed-in-notice.tsx",
  "src/features/learn/capstone-forms.tsx",
  "src/features/learn/dashboard/journey.ts",
  "src/features/learn/dashboard/profile-tip.tsx",
  "src/features/learn/dashboard/tabs.tsx",
  "src/features/learn/dashboard/tool-locked.tsx",
  "src/features/learn/dashboard/week.tsx",
  "src/features/learn/reader/assessment.tsx",
  "src/features/learn/reader/lesson-reader.tsx",
  "src/features/learn/reader/progress-controls.tsx",
  "src/features/learn/roadmap/roadmap-view.tsx",
  "src/features/learn/session-flow/load.tsx",
  "src/features/learn/session-flow/own-session-form.tsx",
  "src/features/learn/session-flow/session-flow.tsx",
  "src/features/learn/session-flow/timer-panel.tsx",
  "src/features/learn/shell/app-bar.tsx",
  "src/features/learn/shell/learner-shell.tsx",
  "src/features/learn/shell/nav-items.tsx",
  "src/features/learn/shell/nav-match.ts",
  "src/features/learn/shell/timer-chip.tsx",
  "src/features/learn/shell/titles.ts",
  "src/features/profile/data-section.tsx",
  "src/features/study/capstone-v2.tsx",
  "src/features/study/journal-board.tsx",
  "src/features/study/method-board.tsx",
  "src/features/study/onboarding-form.tsx",
  "src/features/study/start-here.tsx",
  "src/features/study/use-draft.ts",
  "src/lib/safe-next.ts",
];
const PATTERN = /\/learn(\/|["'`#?])/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p.split("\\").join("/"));
  }
  return out;
}

describe("no hard-coded learner routes", () => {
  const holders = walk("src").filter((f) => !ALLOWED.has(f) && PATTERN.test(readFileSync(f, "utf8"))).sort();
  it("no file outside the legacy list builds a /learn/ path", () => {
    assert.deepEqual(holders.filter((f) => !LEGACY.includes(f)), [], "use lib/routes.ts instead of a /learn/ string");
  });
  it("the legacy list holds only files that still need migrating", () => {
    assert.deepEqual(LEGACY.filter((f) => !holders.includes(f)), [], "remove migrated files from LEGACY");
  });
});
