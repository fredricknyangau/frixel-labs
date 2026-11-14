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
export async function createAccount(role: "admin" | "instructor" | "learner", displayName = `E2E ${role}`): Promise<{ email: string; password: string }> {
  assertLocal();
  const email = `e2e-${role}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const apiDir = path.resolve(__dirname, "../../../api");
  const out = execFileSync("node", ["dist/cli/index.js", "create-invite", "--email", email, "--role", role], { cwd: apiDir, encoding: "utf8" });
  const token = /\/invite\/([A-Za-z0-9_-]{43})/.exec(out)?.[1];
  if (!token) throw new Error("could not read the invite link from the CLI output");
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/auth/invites/${token}/accept`, {
    headers: { Origin: origin, "X-Frixel-Request": "1" },
    data: { displayName, password: PASSWORD },
  });
  expect(res.status()).toBe(201);
  await api.dispose();
  return { email, password: PASSWORD };
}

/** Submits a public access request like the website form does. A random X-Forwarded-For keeps the per-IP rate limit (5/hour) out of the way: local API only. */
export async function submitAccessRequest(email: string, courseSlug?: string, name = "E2E Applicant"): Promise<void> {
  assertLocal();
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/academy/access-requests`, {
    headers: { Origin: origin, "X-Frixel-Request": "1", "X-Forwarded-For": `10.${rand()}.${rand()}.${rand()}` },
    data: {
      name, email, ...(courseSlug ? { courseSlug } : {}), experienceLevel: "new_to_tech",
      hoursPerWeek: "4-7", device: "laptop", motivation: "End-to-end test request.", consent: true,
    },
  });
  expect(res.status()).toBe(202);
  await api.dispose();
}
/** Submits the company contact form's payload like the website does (a random X-Forwarded-For keeps the per-IP limit out of the way: local API only). */
export async function submitLead(email: string, name = "E2E Lead"): Promise<void> {
  assertLocal();
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/site/leads`, {
    headers: { Origin: origin, "X-Frixel-Request": "1", "X-Forwarded-For": `10.${rand()}.${rand()}.${rand()}` },
    data: { name, email, organisation: "E2E Ltd", building: "An end-to-end test system.", stage: "building", need: "A review of the end-to-end test.", context: "build", consent: true },
  });
  expect(res.status()).toBe(202);
  await api.dispose();
}
const rand = () => Math.floor(Math.random() * 250) + 1;

/** Accepts an invite link over HTTP, as the learner would. */
export async function acceptInviteLink(link: string, displayName = "E2E Learner"): Promise<number> {
  assertLocal();
  const token = /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)?.[1];
  if (!token) throw new Error("not an invite link");
  const api = await request.newContext();
  const res = await api.post(`${apiUrl}/api/v1/auth/invites/${token}/accept`, {
    headers: { Origin: origin, "X-Frixel-Request": "1" },
    data: { displayName, password: PASSWORD },
  });
  const status = res.status();
  await api.dispose();
  return status;
}

/** Issues the operator-issued enrolment code for a staff account through the CLI, exactly as an operator would. */
export function issueEnrolmentCode(email: string): string {
  const out = runCli(["issue-staff-enrolment", "--email", email]);
  const code = /^\s{2}([A-Za-z0-9_-]{43})\s*$/m.exec(out)?.[1];
  if (!code) throw new Error("could not read the enrolment code from the CLI output");
  return code;
}

function runCli(args: string[]): string {
  assertLocal();
  const apiDir = path.resolve(__dirname, "../../../api");
  return execFileSync("node", ["dist/cli/index.js", ...args], { cwd: apiDir, encoding: "utf8" });
}

/** A learner with access to the pilot course, a started capstone project and a submitted stage-1 milestone (all through the real API). */
export async function createLearnerWithSubmission(tag: string): Promise<{ email: string; displayName: string }> {
  const { email } = await createAccount("learner");
  runCli(["seed-capstone"]);
  runCli(["grant-access", "--email", email, "--course", "build-with-ai-ship-it-properly"]);
  const api = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { Origin: origin, "X-Frixel-Request": "1" } });
  expect((await api.post("/api/v1/auth/login", { data: { email, password: PASSWORD } })).status()).toBe(200);
  const base = "/api/v1/learn/capstone/build-with-ai-capstone";
  expect((await api.post(`${base}/project`, { data: { title: `E2E capstone project ${tag}`, summary: "A project created by the browser test." } })).status()).toBe(200);
  expect((await api.post(`${base}/milestones/1/submissions`, { data: { links: ["https://github.com/example/e2e"], notes: `Discovery notes from the E2E learner ${tag}.` } })).status()).toBe(201);
  await api.dispose();
  return { email, displayName: "E2E learner" };
}

/**
 * Local-database helper for tests only: pretend a staff member's last step-up was 11 minutes ago, so the
 * console must ask for a fresh authenticator code. Refuses anything but the local throwaway database.
 */
export function ageStepUp(email: string): void {
  assertLocal();
  execFileSync(
    "psql",
    ["-h", "127.0.0.1", "-p", process.env.E2E_DB_PORT ?? "5433", "-U", "frixel", "-d", process.env.E2E_DB_NAME ?? "frixel_academy", "-v", "ON_ERROR_STOP=1", "-v", `email=${email}`, "-f", "-"],
    {
      input: `UPDATE identity.session_mfa SET step_up_at = now() - interval '11 minutes' WHERE session_id IN (SELECT s.id FROM identity.sessions s JOIN identity.users u ON u.id = s.user_id WHERE u.email = :'email');`,
      env: { ...process.env, PGPASSWORD: process.env.E2E_DB_PASSWORD ?? "frixel_dev_only" },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
}

/**
 * A learner with access to the flagship course who opened its first lesson and submitted one quiz attempt (all through the real API,
 * choosing the first option of every question, so the attempt is usually not passed). Returns the learner's display name.
 */
export async function createLearnerWithQuizAttempt(): Promise<{ email: string; displayName: string }> {
  const { email } = await createAccount("learner");
  runCli(["grant-access", "--email", email, "--course", "build-with-ai-ship-it-properly"]);
  const api = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { Origin: origin, "X-Frixel-Request": "1" } });
  expect((await api.post("/api/v1/auth/login", { data: { email, password: PASSWORD } })).status()).toBe(200);
  const lesson = "/api/v1/learn/courses/build-with-ai-ship-it-properly/lessons/your-study-budget";
  expect((await api.post(`${lesson}/progress`, { data: { action: "viewed" } })).status()).toBe(200);
  const quiz = (await (await api.get(`${lesson}/assessment`)).json()) as { lessonVersionId: string; questions: { id: string; type: string; options: { id: string }[] }[] };
  // explain_why is reflection evidence, never part of an attempt.
  const answers = Object.fromEntries(quiz.questions.filter((q) => q.type !== "explain_why").map((q) => [q.id, [q.options[0]!.id]]));
  expect((await api.post(`${lesson}/assessment/attempts`, { data: { id: crypto.randomUUID(), lessonVersionId: quiz.lessonVersionId, answers } })).status()).toBe(201);
  await api.dispose();
  return { email, displayName: "E2E learner" };
}

/**
 * A learner who left feedback, started the capstone, submitted stage 1 and published a portfolio (all through the real API).
 * Returns the portfolio slug so the test can find the row.
 */
export async function createLearnerWithCommunityData(): Promise<{ email: string; slug: string; feedback: string }> {
  const { email } = await createAccount("learner");
  runCli(["seed-capstone"]);
  runCli(["grant-access", "--email", email, "--course", "build-with-ai-ship-it-properly"]);
  const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const slug = `e2e-${tag}`;
  const feedback = `E2E feedback ${tag}: the map page is confusing`;
  const api = await request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { Origin: origin, "X-Frixel-Request": "1" } });
  expect((await api.post("/api/v1/auth/login", { data: { email, password: PASSWORD } })).status()).toBe(200);
  expect((await api.post("/api/v1/academy/me/feedback", { data: { text: feedback, page: "/learn/map" } })).status()).toBe(201);
  const base = "/api/v1/learn/capstone/build-with-ai-capstone";
  expect((await api.post(`${base}/project`, { data: { title: `E2E community project ${tag}`, summary: "A project created by the browser test." } })).status()).toBe(200);
  expect((await api.post(`${base}/milestones/1/submissions`, { data: { links: ["https://github.com/example/e2e"], notes: `Discovery notes ${tag}.` } })).status()).toBe(201);
  const mine = (await (await api.get("/api/v1/academy/me/portfolio")).json()) as { choices: { capstoneProjects: { refId: string }[] } };
  expect((await api.put("/api/v1/academy/me/portfolio", { data: { slug, headline: `E2E builder ${tag}`, items: [{ kind: "capstone_project", refId: mine.choices.capstoneProjects[0]!.refId }] } })).status()).toBe(200);
  expect((await api.post("/api/v1/academy/me/portfolio/consent", { data: { confirm: true } })).status()).toBe(200);
  await api.dispose();
  return { email, slug, feedback };
}
