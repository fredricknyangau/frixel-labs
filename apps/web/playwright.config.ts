import { defineConfig } from "@playwright/test";

/**
 * Browser e2e for the Academy (hand-off v3). It expects a RUNNING stack: the API (npm -w @frixel/api run start), the web
 * app (next dev / next start) and a learner account created for testing. Nothing here starts servers or creates accounts.
 *
 *   E2E_BASE_URL       default http://academy.localhost:3000
 *   E2E_EMAIL / E2E_PASSWORD   a TEST learner with access to the prompt-engineering-pilot course (never a real account)
 *   PLAYWRIGHT_CHROMIUM_PATH   optional path to a Chromium binary
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://academy.localhost:3000",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
    trace: "retain-on-failure",
    video: process.env.CI ? "retain-on-failure" : "off", // CI only: a failing spec leaves a recording next to its trace
  },
});
