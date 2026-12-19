const { readManifest } = require("../../scripts/cypress/manifest.cjs");

function registerTasks(on, settings) {
  on("task", {
    "manifest:summary"() {
      const { counts, total } = readManifest();
      return { total, ...counts, implementedApplicationCases: 0 };
    },
    "foundation:metadata"() {
      const { counts, total } = readManifest();
      return {
        stage: "foundation",
        suite: settings.suite,
        runId: settings.runId,
        cypressVersion: require("cypress/package.json").version,
        reporterVersion: require("cypress-mochawesome-reporter/package.json").version,
        planned: { total, ...counts },
        applicationSuitesEnabled: false,
        databaseTasksRegistered: false,
      };
    },
  });
}

module.exports = { registerTasks };
