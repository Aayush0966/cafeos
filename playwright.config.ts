import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const url = process.env.TEST_DATABASE_URL;
// These tests fill the database with made-up cafés. Keep them out of a real one.
if (!url || !/test/.test(new URL(url).pathname))
  throw new Error('Set TEST_DATABASE_URL to a database with "test" in its name.');
process.env.DATABASE_URL = url;

const PORT = 3210;

/** Runs against a real build, so do `pnpm build` first. */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.mts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: devices["Pixel 7"] },
    {
      name: "computer",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 820 } },
    },
  ],
  webServer: {
    command: `pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/t`,
    env: { DATABASE_URL: url, CAFEOS_INVITE_CODE: "test-invite-code" },
    reuseExistingServer: false,
  },
});
