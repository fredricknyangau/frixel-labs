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

const cli = (args: string[]) => execFileSync("node", ["dist/cli/index.js", ...args], { cwd: path.resolve(__dirname, "../../api"), encoding: "utf8" });
/** Publishes the repository's Academy content (idempotent). Local API only. */
export function publishContent() { assertLocal(); cli(["publish-content"]); }
/** Grants a course to an existing learner. Local API only. */
export function grantAccess(email: string, course = "build-with-ai-ship-it-properly") { assertLocal(); cli(["grant-access", "--email", email, "--course", course]); }
/** Seeds the pilot capstone definition so the capstone pages exist. Local API only. */
export function seedCapstone() { assertLocal(); cli(["seed-capstone"]); }

/**
 * Runs SQL against the LOCAL test database through psql (stdin, so :'var' interpolation works). Used only to put a row in a
 * state the product reaches through staff tools (a hidden portfolio, a triaged note) or to age a focus block.
 * Returns false when E2E_DATABASE_URL is not set, so those checks can skip themselves.
 */
export function sql(statement: string, vars: Record<string, string> = {}): boolean {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) return false;
  const host = new URL(url).hostname;
  if (!["127.0.0.1", "localhost"].includes(host)) throw new Error(`Refusing to run SQL on ${host}`);
  const args = [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", ...Object.entries(vars).flatMap(([k, v]) => ["-v", `${k}=${v}`])];
  execFileSync("psql", args, { input: statement, stdio: ["pipe", "ignore", "inherit"] });
  return true;
}
