import { defineConfig } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const port = new URL(baseURL).port || "3000";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PATAWI_TEST_BUILD: "true",
      DATABASE_URL:
        process.env.E2E_DATABASE_URL || "mysql://root:@127.0.0.1:3307/patawi_pos",
      SESSION_SECRET:
        process.env.SESSION_SECRET || "0123456789abcdef0123456789abcdef",
    },
  },
});
