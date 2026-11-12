import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, request } from "@playwright/test";

const apiUrl = process.env.E2E_API_URL ?? "http://127.0.0.1:4000";
const origin = process.env.E2E_BASE_URL ?? "http://admin.localhost:3001";
export const PASSWORD = "correct horse battery staple";

/** Safety: these helpers create accounts, so they only ever talk to a local API. */
function assertLocal() {
  const host = new URL(apiUrl).hostname;
  if (!["127.0.0.1", "localhost"].includes(host)) throw new Error(`Refusing to create test accounts on ${host}`);
}

/** Creates an account through the operator CLI (existing behaviour) and accepts the invite over HTTP. */
export async function createAccount(role: "admin" | "learner"): Promise<{ email: string; password: string }> {
  assertLocal();
  const email = `e2e-${role}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const apiDir = path.resolve(__dirname, "../../../api");
  const out = execFileSync("node", ["dist/cli/index.js", "create-invite", "--email", email, "--role", role], { cwd: apiDir, encoding: "utf8" });
  const token = /\/invite\/([A-Za-z0-9_-]{43})/.exec(out)?.[1];
  if (!token) throw new Error("could not read the invite link from the CLI output");
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/auth/invites/${token}/accept`, {
    headers: { Origin: origin, "X-Frixel-Request": "1" },
    data: { displayName: `E2E ${role}`, password: PASSWORD },
  });
  expect(res.status()).toBe(201);
  await api.dispose();
  return { email, password: PASSWORD };
}
