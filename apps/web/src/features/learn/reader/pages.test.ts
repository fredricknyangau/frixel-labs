import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pageMap } from "./pages.ts";

describe("pageMap", () => {
  it("keeps text before the first heading on page 0", () => {
    assert.deepEqual(pageMap(["P", "UL", "H2", "P", "PRE", "H2", "P"]), [0, 0, 1, 1, 1, 2, 2]);
  });
  it("is empty for an empty article", () => { assert.deepEqual(pageMap([]), []); });
  it("numbers consecutive headings one page each", () => { assert.deepEqual(pageMap(["H2", "H2", "H2"]), [1, 2, 3]); });
});
