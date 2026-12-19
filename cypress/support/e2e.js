import "cypress-mochawesome-reporter/register";
import "./commands";

before(function () {
  if (Cypress.config("baseUrl") !== null) {
    throw new Error("Only isolated foundation checks are authorized in Stage 1.");
  }
});
