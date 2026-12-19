const { spawnSync } = require("node:child_process");
const L = require("./local.cjs");
const G = require("./guard.cjs");
const F = require("./fixtures.cjs");
function prisma(lease, args) {
  const entry = L.path.join(L.path.dirname(require.resolve("prisma/package.json")), "build/index.js");
  const result = spawnSync(process.execPath, [entry, ...args, "--config", L.path.join(__dirname, "prisma.config.cjs")], {
    cwd: L.project, env: { ...process.env, DATABASE_URL: lease.env.PATAWI_CYPRESS_DATABASE_URL, PATAWI_CYPRESS_DATABASE_URL: lease.env.PATAWI_CYPRESS_DATABASE_URL }, encoding: "utf8", windowsHide: true, timeout: 120000,
  });
  // CLI output is captured, never forwarded: URLs and passwords must not enter reports.
  if (result.error || result.status !== 0) L.fail(`PRISMA_${args.join("_").toUpperCase()}_FAILED`);
}
async function migrate({ bootstrap = false } = {}) {
  const lease = await G.openGuard({ mutation: true, bootstrap });
  try {
    await lease.check();
    prisma(lease, ["generate"]);
    await lease.check();
    prisma(lease, ["migrate", "deploy"]);
    G.assertObserved(await G.observe(lease.connection), lease.identity);
    const migrations = await lease.connection.query("SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY migration_name");
    const expected = L.fs.readdirSync(L.path.join(L.project, "prisma/migrations"), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
    if (migrations.length !== expected.length || migrations.some((row, i) => row.migration_name !== expected[i] || !row.finished_at || row.rolled_back_at)) L.fail("MIGRATION_HISTORY_REJECTED");
    if (bootstrap) {
      // Only the initial empty schema uses the private bootstrap marker, because Setting does not exist yet.
      G.assertFlag(lease.env);
      const lock = await lease.connection.query("SELECT IS_USED_LOCK(?) = CONNECTION_ID() AS owned", [L.lockName]);
      if (Number(lock[0].owned) !== 1 || L.readIdentity().marker !== lease.identity.marker) L.fail("BOOTSTRAP_LOCK_OR_MARKER_REJECTED");
      await lease.connection.query("INSERT INTO Setting (id, `key`, value, description, updatedAt) VALUES (?, ?, ?, ?, NOW(3))", ["cy-database-marker", L.markerKey, lease.identity.marker, "Cypress database identity; not an operational POS setting"]);
      lease.identity.phase = "ready";
      L.writeIdentity(lease.identity);
      await G.assertMarker(lease.connection, lease.identity);
    } else await lease.check();
    return { generated: true, deployed: migrations.length, marker: "verified" };
  } finally { await lease.close(); }
}
async function fixture(action) {
  return G.guardedOperation(async lease => { await F.changeFixture(lease, action); return F.snapshot(lease); });
}
async function status() {
  const lease = await G.openGuard();
  try { return { instance: { host: "127.0.0.1", port: 3308, database: "patawi_cypress", user: L.databaseUser, dataDirectory: L.data, serverUuid: lease.identity.serverUuid }, ...(await F.snapshot(lease)) }; }
  finally { await lease.close(); }
}
module.exports = { migrate, fixture, status };
