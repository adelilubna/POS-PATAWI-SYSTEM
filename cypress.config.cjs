const { defineConfig } = require("cypress");
const path = require("node:path");
const { getSettings, assertFoundationOnly, assertArtifactPath } = require("./scripts/cypress/settings.cjs");
const { registerTasks } = require("./cypress/tasks/index.cjs");

const settings = getSettings();
const output = (folder) => path.join(settings.outputRoot, folder);

module.exports = defineConfig({
  viewportWidth: 1440,
  viewportHeight: 1000,
  defaultCommandTimeout: 10000,
  requestTimeout: 15000,
  responseTimeout: 30000,
  pageLoadTimeout: 120000,
  taskTimeout: 30000,
  retries: 0,
  video: true,
  screenshotOnRunFailure: true,
  trashAssetsBeforeRuns: false,
  screenshotsFolder: output("screenshots"),
  videosFolder: output("videos"),
  downloadsFolder: output("downloads"),
  reporter: "cypress-mochawesome-reporter",
  reporterOptions: {
    reportDir: output("html"),
    reportFilename: "index",
    reportPageTitle: "PATAWI POS - Cypress Foundation",
    charts: true,
    embeddedScreenshots: true,
    inlineAssets: true,
    saveAllAttempts: true,
    saveJson: true,
    configOutput: false,
    overwrite: false,
  },
  e2e: {
    baseUrl: settings.suite === "foundation" ? null : "http://127.0.0.1:3100",
    supportFile: "cypress/support/e2e.js",
    specPattern: settings.specPattern,
    testIsolation: true,
    setupNodeEvents(on, config) {
      assertFoundationOnly(settings.suite);
      if (config.baseUrl !== null) throw new Error("Foundation verification must not connect to an application server.");
      for (const field of ["screenshotsFolder", "videosFolder", "downloadsFolder"]) {
        assertArtifactPath(config[field], settings.outputRoot);
      }
      assertArtifactPath(config.reporterOptions.reportDir, settings.outputRoot);
      require("cypress-mochawesome-reporter/plugin")(on);
      registerTasks(on, settings);
      return config;
    },
  },
});
