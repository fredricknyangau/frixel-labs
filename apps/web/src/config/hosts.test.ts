import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHosts } from "./hosts.ts";

const host = createHosts({ site: "https://frixellabs.com", academy: "https://academy.frixellabs.com", nodeEnv: "production" });
const path = createHosts({ site: "https://frixellabs.com", nodeEnv: "production" });

describe("hosts config", () => {
  it("HOST mode builds absolute links from config", () => {
    assert.equal(host.mode, "host");
    assert.equal(host.academyHref("/"), "https://academy.frixellabs.com/");
    assert.equal(host.academyHref("/request-access?course=x"), "https://academy.frixellabs.com/request-access?course=x");
    assert.equal(host.academyHref("/login"), "https://academy.frixellabs.com/login");
    assert.equal(host.siteHref("/"), "https://frixellabs.com/");
    assert.equal(host.siteHref("services"), "https://frixellabs.com/services");
  });
  it("PATH mode maps public pages under /academy and keeps learner paths", () => {
    assert.equal(path.mode, "path");
    assert.equal(path.academyHref("/"), "/academy");
    assert.equal(path.academyHref("/paths/x"), "/academy/paths/x");
    assert.equal(path.academyHref("/request-access?course=x"), "/academy/request-access?course=x");
    assert.equal(path.academyHref("/privacy"), "/academy/privacy");
    assert.equal(path.academyHref("/learn/courses/c"), "/learn/courses/c");
    assert.equal(path.academyHref("/login"), "/login");
    assert.equal(path.siteHref("/services"), "/services");
  });
  it("matches only configured hostnames; unknown hosts get the main site", () => {
    assert.equal(host.hostOf("academy.frixellabs.com"), "academy");
    assert.equal(host.hostOf("ACADEMY.frixellabs.com:443"), "academy");
    assert.equal(host.hostOf("frixellabs.com"), "site");
    assert.equal(host.hostOf("evil.example"), "site");
    assert.equal(host.hostOf("academy.frixellabs.com.evil.example"), "site");
    assert.equal(host.hostOf(undefined), "site");
    assert.equal(path.hostOf("academy.frixellabs.com"), "site");
  });
  it("validates URLs at startup", () => {
    assert.throws(() => createHosts({ site: "not a url" }), /absolute/);
    assert.throws(() => createHosts({ site: "ftp://x.com" }), /http/);
    assert.throws(() => createHosts({ site: "https://x.com/path" }), /origin only/);
    assert.throws(() => createHosts({ site: "https://x.com", academy: "https://x.com" }), /different hostname/);
  });
  it("defaults: dev gets academy.localhost and admin.localhost; production without the vars is PATH mode", () => {
    const dev = createHosts({ nodeEnv: "development" });
    assert.equal(dev.mode, "host");
    assert.equal(dev.academyUrl, "http://academy.localhost:3000");
    assert.equal(dev.adminUrl, "http://admin.localhost:3001");
    assert.equal(dev.adminHref("/sign-in?created=1"), "http://admin.localhost:3001/sign-in?created=1");
    assert.equal(dev.hostOf("academy.localhost:3000"), "academy");
    const prod = createHosts({ nodeEnv: "production" });
    assert.equal(prod.mode, "path");
    assert.equal(prod.adminUrl, undefined);
    assert.equal(prod.adminHref("/sign-in"), undefined);
    const prodAdmin = createHosts({ admin: "https://admin.frixellabs.com", nodeEnv: "production" });
    assert.equal(prodAdmin.adminHref("/sign-in"), "https://admin.frixellabs.com/sign-in");
  });
  it("classifies Academy public paths", () => {
    assert.ok(host.isAcademyPublicPath("/"));
    assert.ok(host.isAcademyPublicPath("/paths/a"));
    assert.ok(host.isAcademyPublicPath("/outcomes"));
    assert.ok(host.isAcademyPublicPath("/p/some-slug"));
    assert.ok(!host.isAcademyPublicPath("/pricing-page"));
    assert.ok(!host.isAcademyPublicPath("/learn"));
    assert.ok(!host.isAcademyPublicPath("/pathsx"));
  });
});
