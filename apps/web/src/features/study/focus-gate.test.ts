import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canCheck, isSettled, retryDelayMs } from "./focus-gate.ts";

describe("focus -> check unlock", () => {
  it("is locked until the server reports a completed focus block", () => {
    assert.equal(canCheck({ focus: false }, null), false);
    assert.equal(canCheck({ focus: false }, { focusBlocksCompleted: 0 }), false);
  });
  it("unlocks from the server count, whichever trigger ended the block, and survives a break being skipped or started", () => {
    assert.equal(canCheck({ focus: false }, { focusBlocksCompleted: 1 }), true);
  });
  it("stays unlocked once the focus step is recorded", () => assert.equal(canCheck({ focus: true }, null), true));
});
describe("block-end retry", () => {
  it("backs off 1s, 2s, 4s ... capped at 30s", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 20].map(retryDelayMs), [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });
  it("treats 404 and 409 as settled (resync), network and 5xx as retryable", () => {
    assert.ok(isSettled(404) && isSettled(409));
    assert.ok(!isSettled(0) && !isSettled(500) && !isSettled(503));
  });
});
