import { defineConfig } from "@playwright/test";

/**
 * Browser e2e for the admin console. It expects a RUNNING stack, exactly like apps/web:
 *   - the API (npm -w @frixel/api run start) against a LOCAL/TEST database, with MFA_ENCRYPTION_KEY set
 *     and the admin origin in ALLOWED_ORIGINS;
 *   - the admin app (npm -w @frixel/admin run start, port 3001).
 * The API's per-IP auth rate limit (AUTH_THROTTLE_LIMIT, default 20/min) is real and applies to these tests too:
 * start the LOCAL test API with AUTH_THROTTLE_LIMIT=1000 (never raise it in production).
 * Test accounts are created through the operator CLI + the invite API. Nothing here touches
 * a real account, and it refuses to run unless the API is on localhost.
 *
 *   E2E_BASE_URL            default http://admin.localhost:3001
 *   E2E_API_URL             default http://127.0.0.1:4000
 *   PLAYWRIGHT_CHROMIUM_PATH optional path to a Chromium binary
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://admin.localhost:3001",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ["--no-sandbox"] } : {},
    trace: "retain-on-failure",
  },
});
