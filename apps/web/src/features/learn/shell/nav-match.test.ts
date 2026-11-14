import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GROUP_MATCH, MATCH } from "./nav-match.ts";

// The learner's visible items. Journal is reachable (from Me) but never highlighted: it is a dashboard tab.
const ITEMS = Object.entries(MATCH);
const on = (p: string) => ITEMS.filter(([, m]) => m(p)).map(([id]) => id);

describe("navigation highlight", () => {
  for (const [path, item] of [
    ["/learn", "dashboard"], ["/learn/progress", "dashboard"], ["/learn/journal", "dashboard"], ["/learn/welcome", "dashboard"], ["/learn/start", "dashboard"],
    ["/learn/study", "session"], ["/learn/plan", "session"], ["/learn/session/new", "own"],
    ["/learn/map", "roadmap"], ["/learn/courses/build-with-ai", "roadmap"], ["/learn/courses/build-with-ai/what-is-a-prompt", "roadmap"], ["/learn/guides/x", "roadmap"], ["/learn/capstone/x", "roadmap"],
    ["/learn/review", "review"], ["/learn/portfolio", "portfolio"], ["/learn/method", "trial"], ["/learn/profile", "profile"],
  ] as const) {
    it(`${path} highlights exactly ${item}`, () => assert.deepEqual(on(path), [item]));
  }
  it("puts the Journal page under the Today group, not Me", () => {
    assert.equal(GROUP_MATCH.today("/learn/journal"), true);
    assert.equal(GROUP_MATCH.me("/learn/journal"), false);
  });
});
