import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, request } from "@playwright/test";

const apiUrl = process.env.E2E_API_URL ?? "http://127.0.0.1:4000";
const origin = process.env.E2E_BASE_URL ?? "http://academy.localhost:3000";
export const PASSWORD = "correct horse battery staple";

/** Safety: these helpers create accounts and invites, so they only ever talk to a local API. */
function assertLocal() {
  const host = new URL(apiUrl).hostname;
  if (!["127.0.0.1", "localhost"].includes(host)) throw new Error(`Refusing to create test accounts on ${host}`);
}

const unique = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Creates an invite through the operator CLI and returns its token (never accepted here). */
export function createInviteToken(tag: string): { email: string; token: string } {
  assertLocal();
  const email = unique(tag);
  const apiDir = path.resolve(__dirname, "../../api");
  const out = execFileSync("node", ["dist/cli/index.js", "create-invite", "--email", email, "--role", "learner"], { cwd: apiDir, encoding: "utf8" });
  const token = /\/invite\/([A-Za-z0-9_-]{43})/.exec(out)?.[1];
  if (!token) throw new Error("could not read the invite link from the CLI output");
  return { email, token };
}

/** A seeded learner: invite from the CLI, accepted over HTTP, like the real flow. */
export async function createLearner(displayName: string): Promise<{ email: string; password: string; displayName: string }> {
  const { email, token } = createInviteToken(displayName.replace(/\W/g, "").toLowerCase());
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/auth/invites/${token}/accept`, { headers: { Origin: origin, "X-Frixel-Request": "1" }, data: { displayName, password: PASSWORD } });
  expect(res.status()).toBe(201);
  await api.dispose();
  return { email, password: PASSWORD, displayName };
}
