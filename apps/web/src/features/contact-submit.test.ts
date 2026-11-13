import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INVALID_MESSAGE, leadPayload, RATE_LIMIT_MESSAGE, submitLead, SUCCESS_MESSAGE, UNAVAILABLE_MESSAGE, type LeadFields } from "./contact-submit.ts";

const fields: LeadFields = {
  name: " Joe Mwangi ", email: " joe@example.com ", organisation: "", building: "A delivery tracking system.", stage: "Building it now",
  need: "An independent design review.", context: "architecture-review", honeypot: "",
};
const respond = (status: number) => (async () => new Response(null, { status })) as unknown as typeof fetch;

describe("submitLead", () => {
  it("success: a 202 is sent, and the message promises a confirmation and 2 working days", async () => {
    assert.deepEqual(await submitLead(fields, respond(202)), { kind: "sent" });
    assert.match(SUCCESS_MESSAGE, /emailed you a confirmation/);
    assert.match(SUCCESS_MESSAGE, /2 working days/);
  });

  it("a 5xx or an unreachable API is unavailable, so the page can offer the mailto fallback", async () => {
    assert.deepEqual(await submitLead(fields, respond(500)), { kind: "unavailable" });
    assert.deepEqual(await submitLead(fields, respond(503)), { kind: "unavailable" });
    assert.deepEqual(await submitLead(fields, (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch), { kind: "unavailable" });
    assert.match(UNAVAILABLE_MESSAGE, /email us directly/);
  });

  it("429 is rate limited, with the network message", async () => {
    assert.deepEqual(await submitLead(fields, respond(429)), { kind: "rate_limited" });
    assert.equal(RATE_LIMIT_MESSAGE, "Too many messages from your network. Try again in an hour, or email us directly.");
  });

  it("400 is invalid", async () => {
    assert.deepEqual(await submitLead(fields, respond(400)), { kind: "invalid" });
    assert.ok(INVALID_MESSAGE.length > 0);
  });

  it("posts JSON to the same-origin endpoint with the CSRF header", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    await submitLead(fields, (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response(null, { status: 202 }); }) as unknown as typeof fetch);
    assert.equal(seen!.url, "/api/v1/site/leads");
    assert.equal(seen!.init.method, "POST");
    assert.equal((seen!.init.headers as Record<string, string>)["X-Frixel-Request"], "1");
  });
});

describe("leadPayload", () => {
  it("trims, maps the stage to its slug, always carries consent, and omits empty optional fields", () => {
    const p = leadPayload(fields);
    assert.equal(p.name, "Joe Mwangi");
    assert.equal(p.email, "joe@example.com");
    assert.equal(p.stage, "building");
    assert.equal(p.consent, true);
    assert.equal("organisation" in p, false);
    assert.equal(p.context, "architecture-review");
  });

  it("drops the general context and falls back to not_sure for an unknown stage", () => {
    const p = leadPayload({ ...fields, context: "general", stage: "Something else", organisation: "Acme" });
    assert.equal("context" in p, false);
    assert.equal(p.stage, "not_sure");
    assert.equal(p.organisation, "Acme");
  });

  it("passes the honeypot value through untouched", () => {
    assert.equal(leadPayload({ ...fields, honeypot: "bot" }).website, "bot");
  });
});
