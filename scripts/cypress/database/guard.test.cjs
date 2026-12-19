const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("./guard.cjs");
const L = require("./local.cjs");
// Synthetic URL is never used to connect; contains no real credentials.
const url = `mysql://${L.databaseUser}:synthetic-unit-value@127.0.0.1:3308/patawi_cypress`;
const identity = { database: "patawi_cypress", port: 3308, user: L.databaseUser, serverUuid: "unit-instance", dataDirectory: L.data, marker: "unit-marker", phase: "ready" };
const observed = { database: "patawi_cypress", port: 3308, serverUuid: "unit-instance", dataDirectory: L.data, currentUser: `${L.databaseUser}@127.0.0.1` };
test("accept only the fixed Cypress target", () => assert.equal(G.assertTarget(url, identity).port, 3308));
for (const [name, target, error] of [
  ["main MySQL port", url.replace(":3308/", ":3306/"), /TARGET_PORT_REJECTED/],
  ["other schema", url.replace(/\/patawi_cypress$/, "/other"), /TARGET_SCHEMA_REJECTED/],
  ["other host", url.replace("127.0.0.1", "localhost"), /TARGET_HOST_REJECTED/],
  ["other account", url.replace(L.databaseUser, "root"), /TARGET_USER_REJECTED/],
  ["URL query options", `${url}?database=other`, /TARGET_SCHEMA_REJECTED/],
  ["missing dedicated URL", undefined, /TARGET_URL_REJECTED/],
]) test(`reject ${name} before network access`, () => assert.throws(() => G.assertTarget(target, identity), error));
for (const value of [undefined, "false", "1", "TRUE", true]) test(`reject reset flag ${String(value)}`, () => assert.throws(() => G.assertFlag({ PATAWI_CYPRESS_ALLOW_RESET: value }), /RESET_NOT_EXPLICITLY_ALLOWED/));
test("explicit true flag accepted", () => G.assertFlag({ PATAWI_CYPRESS_ALLOW_RESET: "true" }));
test("correct live identity shape accepted", () => G.assertObserved(observed, identity));
for (const [name, changed, error] of [
  ["schema", { database: "other" }, /CONNECTED_SCHEMA_REJECTED/],
  ["port", { port: 3306 }, /CONNECTED_PORT_REJECTED/],
  ["UUID", { serverUuid: "other" }, /CONNECTED_INSTANCE_REJECTED/],
  ["data directory", { dataDirectory: "C:/laragon/data/mysql-8" }, /CONNECTED_INSTANCE_REJECTED/],
  ["current account", { currentUser: "root@localhost" }, /CONNECTED_USER_REJECTED/],
]) test(`reject unexpected connected ${name}`, () => assert.throws(() => G.assertObserved({ ...observed, ...changed }, identity), error));
test("invalid database marker rejects without mutation", async () => {
  const queries = [];
  await assert.rejects(() => G.assertMarker({ async query(sql) { queries.push(sql); return [{ value: "wrong" }]; } }, identity), /DATABASE_MARKER_REJECTED/);
  assert.equal(queries.length, 1);
  assert.ok(queries[0].startsWith("SELECT "));
});

test("invalid targets and disabled flag never reach a connection attempt", async () => {
  const original = L.driver.createConnection;
  let attempts = 0;
  L.driver.createConnection = async () => { attempts++; throw new Error("Unexpected network access"); };
  try {
    for (const target of [url.replace(":3308/", ":3306/"), url.replace(/\/patawi_cypress$/, "/other"), url.replace("127.0.0.1", "localhost"), url.replace(L.databaseUser, "root")]) {
      await assert.rejects(() => G.openGuard({ mutation: true, identity, environment: { PATAWI_CYPRESS_DATABASE_URL: target, PATAWI_CYPRESS_ALLOW_RESET: "true" } }), /TARGET_/);
    }
    await assert.rejects(() => G.openGuard({ mutation: true, identity, environment: { PATAWI_CYPRESS_DATABASE_URL: url } }), /RESET_NOT_EXPLICITLY_ALLOWED/);
    assert.equal(attempts, 0);
  } finally { L.driver.createConnection = original; }
});
test("fixture cannot mutate through a read-only lease", async () => {
  const F = require("./fixtures.cjs");
  await assert.rejects(() => F.changeFixture({ mutation: false }, "cleanup"), /MUTATION_LEASE_REQUIRED/);
});
test("Next.js environment cannot be built from a read-only lease", () => {
  assert.throws(() => G.nextEnvironment({ mutation: false }), /MUTATION_LEASE_REQUIRED/);
});
test("browser tasks require an exclusive mutation lease and reject all arguments", async () => {
  const { createDatabaseTasks } = require("../../../cypress/tasks/database.cjs");
  assert.throws(() => createDatabaseTasks({ mutation: false }), /MUTATION_LEASE_REQUIRED/);
  const tasks = createDatabaseTasks({ mutation: true });
  for (const task of Object.values(tasks)) {
    await assert.rejects(() => task({ sql: "not-accepted", database: "other" }), /DATABASE_TASK_ARGUMENTS_REJECTED/);
  }
});
