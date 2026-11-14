import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { autoRetryAllowed, endErrorMessage, isSettled, MAX_AUTO_RETRIES, retryDelayMs, shouldResync } from "./focus-gate.ts";

describe("block-end retry", () => {
  it("backs off 1s, 2s, 4s ... capped at 30s", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 20].map(retryDelayMs), [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });
  it("treats 404 and 409 as settled (resync), network and 5xx as retryable", () => {
    assert.ok(isSettled(404) && isSettled(409));
    assert.ok(!isSettled(0) && !isSettled(500) && !isSettled(503));
  });
  it("stops retrying on its own after the cap and says so", () => {
    assert.ok(autoRetryAllowed(MAX_AUTO_RETRIES - 1));
    assert.ok(!autoRetryAllowed(MAX_AUTO_RETRIES));
    assert.match(endErrorMessage("Could not reach the server.", 1), /Could not reach the server\. We will try again shortly\./);
    assert.match(endErrorMessage(undefined, MAX_AUTO_RETRIES), /Press Try again\./);
  });
});

describe("session screen resync after a block ends", () => {
  const ended = (o: Partial<Parameters<typeof shouldResync>[0] & object> = {}) => ({ sessionId: "s1", kind: "focus" as const, outcome: "completed" as const, ...o });
  it("re-reads for a completed focus block of this session, whichever trigger ended it", () => assert.ok(shouldResync(ended(), "s1")));
  it("re-reads after a 404/409 (ended in another tab or device): the server view is the truth", () => assert.ok(shouldResync(ended({ outcome: "unknown" }), "s1")));
  it("ignores a block of another session, a break, a cancelled block and no session", () => {
    assert.ok(!shouldResync(ended({ sessionId: "s2" }), "s1"));
    assert.ok(!shouldResync(ended({ kind: "break" }), "s1"));
    assert.ok(!shouldResync(ended({ outcome: "cancelled" }), "s1"));
    assert.ok(!shouldResync(ended(), null));
    assert.ok(!shouldResync(null, "s1"));
  });
});
