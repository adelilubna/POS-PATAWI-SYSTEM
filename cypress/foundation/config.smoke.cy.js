describe("PATAWI Cypress foundation (no application or database)", () => {
  it("FOUNDATION-001 loads support, reporter, and the 100-case manifest", () => {
    cy.visit("cypress/fixtures/foundation.html");
    cy.getVisible("#foundation-evidence").should("have.length", 1);
    cy.foundationMetadata().then((metadata) => {
      expect(metadata.stage).to.equal("foundation");
      expect(metadata.cypressVersion).to.equal("16.5.1");
      expect(metadata.reporterVersion).to.equal("5.0.0");
      expect(metadata.planned.total).to.equal(100);
      expect(metadata.planned.frontend).to.equal(44);
      expect(metadata.planned.backend).to.equal(56);
      expect(metadata.applicationSuitesEnabled).to.equal(false);
      expect(metadata.databaseTasksRegistered).to.equal(false);
      cy.get("#foundation-actual").invoke("text", `${metadata.planned.total} kasus terencana: ${metadata.planned.frontend} Front End, ${metadata.planned.backend} Back End; aplikasi diblokir`);
      cy.get("#foundation-run").invoke("text", metadata.runId);
      cy.addTestContext({ title: "Foundation metadata (not application results)", value: metadata });
    });
    cy.scenarioMetadata("BE-053").then((scenario) => {
      expect(scenario.implementationStatus).to.equal("planned");
      expect(scenario.expectedResults.join(" ")).to.include("ID");
    });
    cy.get("#foundation-result").invoke("text", "PASS");
    cy.screenshot("FOUNDATION-001__PASS", { capture: "fullPage" });
  });
});
