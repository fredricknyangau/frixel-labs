import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHosts } from "../config/hosts.ts";
import { createRoutes, RESERVED_COURSE_SLUGS } from "./routes.ts";

const host = createRoutes(createHosts({ site: "https://frixellabs.com", academy: "https://academy.frixellabs.com", nodeEnv: "production" }));
const path = createRoutes(createHosts({ site: "https://frixellabs.com", nodeEnv: "production" }));

describe("learner routes", () => {
  it("path mode keeps /learn paths (the prefix is added in one place only)", () => {
    assert.equal(path.studyHref(), "/learn/study");
    assert.equal(path.lessonHref("c", "l"), "/learn/study/c/l");
    assert.equal(path.lessonHref("c", "l", "quiz"), "/learn/study/c/l#quiz");
    assert.equal(path.lessonAgainHref("c", "l"), "/learn/study/c/l?again=1");
    assert.equal(path.ownSessionHref(), "/learn/study/own");
    assert.equal(path.ownSessionHref(true), "/learn/study/own?run=1");
    assert.equal(path.courseHref("c"), "/learn/courses/c");
    assert.equal(path.mapHref(), "/learn/map");
    assert.equal(path.capstoneHref(), "/learn/capstone");
    assert.equal(path.capstoneHref("api"), "/learn/capstone/api");
    assert.equal(path.profileHref("data"), "/learn/profile#data");
    assert.equal(path.guideHref("g"), "/learn/guides/g");
  });
  it("host mode makes absolute Academy URLs, with the same shapes", () => {
    assert.equal(host.studyHref(), "https://academy.frixellabs.com/learn/study");
    assert.equal(host.lessonHref("c", "l", "quiz"), "https://academy.frixellabs.com/learn/study/c/l#quiz");
    assert.equal(host.ownSessionHref(), "https://academy.frixellabs.com/learn/study/own");
    assert.equal(host.courseHref("c"), "https://academy.frixellabs.com/learn/courses/c");
    assert.equal(host.mapHref(), "https://academy.frixellabs.com/learn/map");
    assert.equal(host.capstoneHref("api"), "https://academy.frixellabs.com/learn/capstone/api");
  });
  it("encodes segments so a slug can never change the path", () => {
    assert.equal(path.lessonHref("a/b", "c d"), "/learn/study/a%2Fb/c%20d");
    assert.equal(path.courseHref("../x"), "/learn/courses/..%2Fx");
  });
  it("refuses the reserved course slug", () => {
    assert.deepEqual([...RESERVED_COURSE_SLUGS], ["own"]);
    assert.throws(() => path.lessonHref("own", "l"));
  });
});
