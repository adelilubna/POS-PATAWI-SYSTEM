const path = require("node:path");
const { randomUUID } = require("node:crypto");

const projectRoot = path.resolve(__dirname, "../..");
const artifactsRoot = path.join(projectRoot, "artifacts", "cypress");
const suites = ["foundation", "frontend", "backend", "all"];

function getSettings(options = {}) {
  const suite = options.suite ?? process.env.PATAWI_CYPRESS_SUITE ?? "foundation";
  const runId = options.runId ?? process.env.PATAWI_CYPRESS_RUN_ID ??
    `stage1-${new Date().toISOString().replace(/[^0-9TZ]/g, "")}-${randomUUID().slice(0, 8)}`;

  if (!suites.includes(suite)) throw new Error("Unknown Cypress suite.");
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(runId)) throw new Error("Invalid Cypress run ID.");

  const outputRoot = path.join(artifactsRoot, runId, suite);
  const specPattern = suite === "foundation"
    ? "cypress/foundation/**/*.cy.js"
    : suite === "all"
      ? "cypress/e2e/{frontend,backend}/**/*.cy.js"
      : `cypress/e2e/${suite}/**/*.cy.js`;

  return { suite, runId, projectRoot, artifactsRoot, outputRoot, specPattern };
}

function assertFoundationOnly(suite) {
  if (suite !== "foundation") {
    throw new Error(
      "STAGE_1_ONLY: Application suites are not implemented or enabled. " +
      "No application server or database is contacted. Use --dry-run to inspect planned cases.",
    );
  }
}

function assertArtifactPath(filename, outputRoot) {
  if (typeof filename !== "string") throw new Error("Artifact path is missing.");
  const relative = path.relative(outputRoot, path.resolve(filename));
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative)) {
    throw new Error("Artifact path must stay inside the current Cypress run directory.");
  }
}

module.exports = { getSettings, assertFoundationOnly, assertArtifactPath };
