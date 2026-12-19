import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { writeSummary } from "./summarize.mjs";

const require = createRequire(import.meta.url);
const { getSettings, assertFoundationOnly } = require("./settings.cjs");
const { readManifest } = require("./manifest.cjs");

async function main() {
  const args = process.argv.slice(2);
  let suite = "foundation";
  let dryRun = false;
  let open = false;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--suite") suite = args[++index];
    else if (argument === "--dry-run") dryRun = true;
    else if (argument === "--open") open = true;
    else throw new Error(`Unknown argument: ${argument}`);
  }
  if (!suite) throw new Error("--suite requires a value.");
  const settings = getSettings({ suite });
  const { counts, total } = readManifest();
  const selected = suite === "all" ? total : counts[suite] ?? 0;
  if (dryRun) {
    console.log(JSON.stringify({
      suite, specPattern: settings.specPattern,
      plannedApplicationCases: selected, totalPlanned: total,
      applicationCasesImplemented: 0, applicationSuitesEnabled: false,
      artifacts: path.relative(settings.projectRoot, settings.outputRoot),
      action: "Inspection only; no server, browser, or database started.",
    }, null, 2));
    return;
  }

  assertFoundationOnly(suite);
  const started = performance.now();
  process.env.PATAWI_CYPRESS_SUITE = suite;
  process.env.PATAWI_CYPRESS_RUN_ID = settings.runId;
  const inheritedElectronMode = process.env.ELECTRON_RUN_AS_NODE;
  delete process.env.ELECTRON_RUN_AS_NODE;
  try {
    const cypress = require("cypress");
    const options = { project: settings.projectRoot, configFile: path.join(settings.projectRoot, "cypress.config.cjs") };
    if (open) {
      await cypress.open({ ...options, e2e: true });
      return;
    }
    await mkdir(settings.outputRoot, { recursive: true });
    const result = await cypress.run({ ...options, browser: "edge", headed: false, record: false });
    const summary = await writeSummary(result, settings, Math.round(performance.now() - started));
    console.log(`Foundation: ${summary.foundation.passed}/${summary.foundation.total} passed; application cases executed: 0.`);
    console.log(`Artifacts: ${path.relative(settings.projectRoot, settings.outputRoot)}`);
    if (summary.status !== "PASSED" || summary.foundation.total === 0) process.exitCode = 1;
  } finally {
    if (inheritedElectronMode === undefined) delete process.env.ELECTRON_RUN_AS_NODE;
    else process.env.ELECTRON_RUN_AS_NODE = inheritedElectronMode;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = error.message.startsWith("STAGE_1_ONLY:") ? 2 : 1;
});
