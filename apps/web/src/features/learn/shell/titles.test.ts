import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { titleFor } from "./titles.ts";

describe("titleFor", () => {
  it("names the dashboard and its sibling tabs", () => {
    assert.equal(titleFor("/learn"), "Dashboard");
    assert.equal(titleFor("/learn/progress"), "Progress");
    assert.equal(titleFor("/learn/journal"), "Journal");
  });
  it("tells the course outline from a lesson", () => {
    assert.equal(titleFor("/learn/courses/build-with-ai"), "Course");
    assert.equal(titleFor("/learn/courses/build-with-ai/what-is-a-prompt"), "Lesson");
  });
  it("names the merged lesson page, the resolver and the own-session page", () => {
    assert.equal(titleFor("/learn/study"), "Today’s session");
    assert.equal(titleFor("/learn/study/build-with-ai/what-is-a-prompt"), "Lesson");
    assert.equal(titleFor("/learn/study/own"), "Own session");
  });
  it("matches nested paths by prefix and falls back to Academy", () => {
    assert.equal(titleFor("/learn/guides/postgresql"), "Guide");
    assert.equal(titleFor("/learn/unknown"), "Academy");
  });
});
