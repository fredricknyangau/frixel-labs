import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { focusBlocksLabel } from "./focus-copy.ts";

describe("focusBlocksLabel", () => {
  it("says so when there are none", () => { assert.equal(focusBlocksLabel(0), "No focus blocks yet"); });
  it("is singular for one", () => { assert.equal(focusBlocksLabel(1), "1 focus block"); });
  it("is plural for more", () => { assert.equal(focusBlocksLabel(3), "3 focus blocks"); });
});
