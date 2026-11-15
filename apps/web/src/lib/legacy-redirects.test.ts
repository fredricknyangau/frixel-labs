import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { legacyLearnerRedirect as r } from "./legacy-redirects.ts";

describe("legacy learner redirects", () => {
  it("/learn/plan goes to /learn/study and keeps the query", () => {
    assert.deepEqual(r("/learn/plan", ""), { path: "/learn/study", search: "" });
    assert.deepEqual(r("/learn/plan/", "?a=1"), { path: "/learn/study", search: "?a=1" });
  });
  it("/learn/plan?own=1 was the running own session", () => {
    assert.deepEqual(r("/learn/plan", "?own=1"), { path: "/learn/study/own", search: "?run=1" });
    assert.deepEqual(r("/learn/plan", "?own=1&x=2"), { path: "/learn/study/own", search: "?run=1&x=2" });
  });
  it("/learn/session/new goes to /learn/study/own", () => {
    assert.deepEqual(r("/learn/session/new", "?topic=sql"), { path: "/learn/study/own", search: "?topic=sql" });
  });
  it("a lesson page moves, a course page does not", () => {
    assert.deepEqual(r("/learn/courses/c/l", "?q=1"), { path: "/learn/study/c/l", search: "?q=1" });
    assert.equal(r("/learn/courses/c", ""), null);
    assert.equal(r("/learn/courses/c/l/extra", ""), null);
  });
  it("leaves everything else alone", () => {
    for (const p of ["/learn", "/learn/study", "/learn/study/c/l", "/learn/map", "/learn/review", "/login"]) assert.equal(r(p, ""), null, p);
  });
});
