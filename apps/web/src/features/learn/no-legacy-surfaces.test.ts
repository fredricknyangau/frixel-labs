import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/** Every note in the Academy is a NotebookPage. The old panels and paper classes must not come back. */
const BANNED = [/\.?paper-ruled/, /paper-margin/, /nb-ruled/, /nb-grid/, /nb-panel/, /NotebookPanel/, /reader-surface/];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name) ? [p] : [];
  });
}

describe("one notebook page", () => {
  it("finds no legacy panel or paper classes under apps/web/src", () => {
    const hits: string[] = [];
    for (const f of files("src")) readFileSync(f, "utf8").split("\n").forEach((line, i) => { for (const re of BANNED) if (re.test(line)) hits.push(`${f}:${i + 1} ${re}`); });
    assert.deepEqual(hits, []);
  });
});
