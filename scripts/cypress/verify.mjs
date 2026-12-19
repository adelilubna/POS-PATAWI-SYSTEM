import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const require = createRequire(import.meta.url);
const { getSettings } = require("./settings.cjs");
const { readManifest } = require("./manifest.cjs");
const { counts, total } = readManifest();
assert.equal(total, 100);
assert.equal(counts.frontend, 44);
assert.equal(counts.backend, 56);
assert.equal(require("cypress/package.json").version, "16.5.1");
assert.equal(require("cypress-mochawesome-reporter/package.json").version, "5.0.0");
assert.equal(typeof require("cypress-mochawesome-reporter"), "function");
assert.equal(typeof require("cypress-mochawesome-reporter/plugin"), "function");

const originalSuite = process.env.PATAWI_CYPRESS_SUITE;
const originalRunId = process.env.PATAWI_CYPRESS_RUN_ID;
try {
  process.env.PATAWI_CYPRESS_RUN_ID = "verify-foundation";
  for (const suite of ["foundation", "frontend", "backend", "all"]) {
    process.env.PATAWI_CYPRESS_SUITE = suite;
    const settings = getSettings();
    const configPath = path.join(settings.projectRoot, "cypress.config.cjs");
    delete require.cache[require.resolve(configPath)];
    const config = require(configPath);
    const events = new Map();
    const on = (name, handler) => events.set(name, handler);
    const resolved = { ...config, ...config.e2e };
    if (suite !== "foundation") {
      assert.throws(() => config.e2e.setupNodeEvents(on, resolved), /STAGE_1_ONLY/);
      assert.equal(events.size, 0);
    } else {
      assert.equal(config.e2e.baseUrl, null);
      config.e2e.setupNodeEvents(on, resolved);
      assert.equal(typeof events.get("before:run"), "function");
      assert.equal(typeof events.get("after:run"), "function");
      const tasks = events.get("task");
      assert.deepEqual(Object.keys(tasks).sort(), ["foundation:metadata", "manifest:summary"]);
      assert.equal(tasks["manifest:summary"]().implementedApplicationCases, 0);
      assert.equal(tasks["foundation:metadata"]().databaseTasksRegistered, false);
    }
    for (const directory of ["cypress/e2e/frontend", "cypress/e2e/backend", "cypress/support", "cypress/cases", "cypress/fixtures", "cypress/tasks", "cypress/foundation"]) {
      assert.ok(existsSync(path.join(settings.projectRoot, directory)), directory);
    }
    assert.equal(config.screenshotOnRunFailure, true);
    assert.equal(config.e2e.testIsolation, true);
  }
} finally {
  if (originalSuite === undefined) delete process.env.PATAWI_CYPRESS_SUITE;
  else process.env.PATAWI_CYPRESS_SUITE = originalSuite;
  if (originalRunId === undefined) delete process.env.PATAWI_CYPRESS_RUN_ID;
  else process.env.PATAWI_CYPRESS_RUN_ID = originalRunId;
}
const binaryEnvironment = { ...process.env };
delete binaryEnvironment.ELECTRON_RUN_AS_NODE;
const binaryPath = path.join(path.dirname(require.resolve("cypress/package.json")), "bin", "cypress");
const binary = spawnSync(process.execPath, [binaryPath, "verify"], {
  env: binaryEnvironment,
  stdio: "inherit",
  windowsHide: true,
});
if (binary.error) throw binary.error;
assert.equal(binary.status, 0, "Cypress binary verification failed.");
console.log(JSON.stringify({
  binary: "PASS", configuration: "PASS", reporter: "PASS", structure: "PASS",
  manifest: { total, ...counts }, applicationCasesImplemented: 0,
  applicationSuiteGuards: "PASS", databaseTasks: 0,
  note: "Foundation verification only; no application server or database accessed.",
}, null, 2));
