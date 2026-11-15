import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

/**
 * Guard (ratchet): learner route strings are built only in lib/routes.ts (and lib/legacy-redirects.ts, proxy.ts, tests).
 * LEGACY lists files that may still hold a `/learn/...` string (empty now). A file not listed, or a listed file that no longer
 * holds one, fails the test.
 */
const ALLOWED = new Set(["src/lib/routes.ts", "src/lib/api-paths.ts", "src/lib/legacy-redirects.ts", "src/proxy.ts"]);
const LEGACY: string[] = []; // fully migrated: the list stays so a future exception must be added here on purpose
const PATTERN = /["'`]\/learn(\/|["'`#?])/; // a string literal that starts with /learn (import paths such as "@/features/learn/..." do not match)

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
