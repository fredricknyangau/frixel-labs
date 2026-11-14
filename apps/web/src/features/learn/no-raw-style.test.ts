import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/**
 * The learner app uses design tokens, never raw colours, and nothing below 11px. Colours live in `app/globals.css` (`@theme`
 * and `.study`), where tokens are defined; everywhere else use `text-accent`, `bg-surface-0`, `var(--ink)` and friends.
 * Comments are ignored.
 */
const ROOTS = ["src/app/(academy)/(learner)", "src/features/learn", "src/features/study"];
const HEX = /#[0-9A-Fa-f]{6}\b/;
const SMALL = /text-\[(0?\.\d+)rem\]/g; // arbitrary Tailwind sizes in rem
const MIN_REM = 11 / 16;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name) ? [p] : [];
  });
}
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/.*$/gm, "$1");
}
function scan(test: (line: string) => string | null): string[] {
  const hits: string[] = [];
  for (const root of ROOTS) for (const f of files(root)) stripComments(readFileSync(f, "utf8")).split("\n").forEach((line, i) => { const h = test(line); if (h) hits.push(`${f}:${i + 1} ${h}`); });
  return hits;
}

describe("learner app styling rules", () => {
  it("has no raw hex colours (use a token)", () => {
    assert.deepEqual(scan((l) => HEX.exec(l)?.[0] ?? null), []);
  });
  it("has no text smaller than 11px", () => {
    assert.deepEqual(scan((l) => { for (const m of l.matchAll(SMALL)) if (Number(m[1]) < MIN_REM - 1e-9) return m[0]; return null; }), []);
  });
});
