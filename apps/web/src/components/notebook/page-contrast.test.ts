import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/**
 * The NotebookPage colour roles are defined once, in globals.css. This test reads them from there (so the table cannot drift from
 * the real CSS) and checks every pair a reader can see: text 4.5:1, field borders and the focus ring 3:1, in cream, graph and Plain.
 * The ratios are printed so they can be pasted into a PR.
 */
const css = readFileSync("src/app/globals.css", "utf8");

function roles(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `no block for ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--(page-[a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1]!, m[2]!.toUpperCase()]));
}
const cream = roles(".notebook-page");
const THEMES: Record<string, Record<string, string>> = {
  cream,
  graph: { ...cream, ...roles('.study[data-paper="graph"] .notebook-page') },
  plain: { ...cream, ...roles('.study[data-plain="true"] .notebook-page, .study [data-reading="plain"] .notebook-page') },
};

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
export const contrast = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };

// [foreground role, minimum ratio]. The focus ring is drawn in --page-text (see `.notebook-page :focus-visible`).
const PAIRS: [string, number][] = [["page-text", 4.5], ["page-text-2", 4.5], ["page-error", 4.5], ["page-accent-text", 4.5], ["page-field-border", 3]];
const GROUNDS = ["page-bg", "page-field"];

describe("NotebookPage colour roles", () => {
  const rows: string[] = [];
  for (const [theme, r] of Object.entries(THEMES)) {
    for (const ground of GROUNDS) {
      for (const [fg, min] of PAIRS) {
        const ratio = contrast(r[fg]!, r[ground]!);
        rows.push(`${theme.padEnd(5)} ${fg.padEnd(18)} on ${ground.padEnd(9)} ${ratio.toFixed(2).padStart(6)}:1  (min ${min})`);
        it(`${theme}: ${fg} on ${ground} is at least ${min}:1`, () => assert.ok(ratio >= min, `${ratio.toFixed(2)}:1`));
      }
    }
    it(`${theme}: every role is defined`, () => { for (const k of ["page-bg", "page-text", "page-text-2", "page-line", "page-field", "page-field-border", "page-error", "page-accent-text"]) assert.ok(r[k] || k === "page-line", k); });
  }
  it("prints the table", () => { console.log(["", ...rows].join("\n")); });
});
