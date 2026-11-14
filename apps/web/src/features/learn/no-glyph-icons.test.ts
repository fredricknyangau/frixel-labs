import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/**
 * Icons in the Academy are SVG (`components/ui/icons.tsx`), never emoji or Unicode glyphs: those are drawn by the operating
 * system, ignore the theme and look different on every device. Meaning always sits in real text beside an icon.
 * Comments are ignored. Callout icons in globals.css are CSS masks, not glyphs.
 */
const ROOTS = ["src/app/(academy)", "src/features/learn", "src/features/study"];
// Emoji and pictographs, arrows, geometric shapes (●), misc symbols and dingbats (✓ ✗ ✎), misc symbols and arrows, variation selector.
const GLYPH = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name) ? [p] : [];
  });
}

/** Blank out comments but keep line breaks, so reported line numbers stay right. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/.*$/gm, "$1");
}

describe("no emoji or glyph icons in the Academy", () => {
  it("finds none in app/(academy), features/learn or features/study", () => {
    const hits: string[] = [];
    for (const root of ROOTS) {
      for (const f of files(root)) {
        stripComments(readFileSync(f, "utf8")).split("\n").forEach((line, i) => {
          const m = GLYPH.exec(line);
          if (m) hits.push(`${f}:${i + 1} ${JSON.stringify(m[0])}  ${line.trim().slice(0, 90)}`);
        });
      }
    }
    assert.deepEqual(hits, [], `Use components/ui/icons.tsx instead:\n${hits.join("\n")}`);
  });
});
