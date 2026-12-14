import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    env: {
      DATABASE_URL:
        "mysql://root:@127.0.0.1:3307/patawi_pos",
      SESSION_SECRET:
        "0123456789abcdef0123456789abcdef",
    },
  },
});
