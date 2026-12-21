import { spawn } from "node:child_process";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

config({ path: ".env.local", quiet: true });
const source = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(source.hostname)) throw new Error("Pengujian ini hanya untuk MySQL lokal.");
const schema = "patawi_feature_test_" + Date.now();
if (!/^patawi_feature_test_\d{13}$/.test(schema)) throw new Error("Nama database test tidak valid.");
const adminUrl = new URL(process.env.PATAWI_TEST_ADMIN_DATABASE_URL || source.toString());
if (!["127.0.0.1", "localhost"].includes(adminUrl.hostname)) throw new Error("Admin pengujian harus MySQL lokal.");
const admin = new PrismaClient({ adapter: new PrismaMariaDb(adminUrl.toString()) });
const testUrl = new URL(adminUrl);
testUrl.pathname = "/" + schema;
const env = {
  ...process.env, PATAWI_TEST_BUILD: "true", PLAYWRIGHT_BASE_URL: process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3102", DATABASE_URL: testUrl.toString(), E2E_DATABASE_URL: testUrl.toString(),
  MIDTRANS_SERVER_KEY: "SB-Mid-server-REPLACE_ME", MIDTRANS_CLIENT_KEY: "SB-Mid-client-REPLACE_ME", MIDTRANS_IS_PRODUCTION: "false",
  SESSION_SECRET: "local-feature-test-session-secret-0123456789",
  ALLOW_DEMO_SEED: "true", DEMO_OWNER_PASSWORD: "DemoOwnerStrong!2026", DEMO_CASHIER_PASSWORD: "DemoCashierStrong!2026",
};
async function run(args) {
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: "inherit", env, windowsHide: true });
    child.once("error", reject);
    child.once("exit", resolve);
  });
  if (code !== 0) throw new Error("Pengujian gagal: " + args[0]);
}
let created = false;
try {
  await admin.$executeRawUnsafe("CREATE DATABASE `" + schema + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  created = true;
  console.log("Database pengujian terisolasi: " + schema);
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  await run(["prisma/seed.js"]);
  await run(["prisma/seed-menu.js"]);
  await run(["--experimental-test-module-mocks", "--import", "./tests/support/register.js", "tests/integration/midtrans-database.mjs"]);
  if (!process.argv.includes("--payments-only")) await run(["node_modules/@playwright/test/cli.js", "test", "--workers=1"]);
  await run(["--import", "./tests/support/register.js", "tests/integration/crud-database.mjs"]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (created) {
    await admin.$executeRawUnsafe("DROP DATABASE `" + schema + "`");
    console.log("Database test sementara telah dibersihkan.");
  }
  await admin.$disconnect();
}
