import manifest from "../cases/manifest.json";

Cypress.Commands.add("getVisible", (selector, options = {}) => {
  return cy.get(selector, options).filter(":visible");
});

Cypress.Commands.add("scenarioMetadata", (id) => {
  const scenario = manifest.cases.find((item) => item.id === id);
  if (!scenario) throw new Error(`Unknown PATAWI test case: ${id}`);
  return cy.wrap(scenario, { log: false });
});

Cypress.Commands.add("foundationMetadata", () => {
  return cy.task("foundation:metadata", null, { log: false });
});
