const L = require("../../scripts/cypress/database/local.cjs");
const F = require("../../scripts/cypress/database/fixtures.cjs");

// Not registered in the foundation suite. A future application runner must hold this lease for its full lifetime.
function createDatabaseTasks(lease) {
  if (!lease?.mutation) L.fail("MUTATION_LEASE_REQUIRED");
  const noArguments = argument => {
    if (argument !== undefined && argument !== null) L.fail("DATABASE_TASK_ARGUMENTS_REJECTED");
  };
  return {
    async "db:reset"(argument) {
      noArguments(argument);
      await F.changeFixture(lease, "reset");
      return F.snapshot(lease);
    },
    async "db:status"(argument) {
      noArguments(argument);
      return F.snapshot(lease);
    },
    async "db:cleanup"(argument) {
      noArguments(argument);
      await F.changeFixture(lease, "cleanup");
      return F.snapshot(lease);
    },
  };
}
module.exports = { createDatabaseTasks };
