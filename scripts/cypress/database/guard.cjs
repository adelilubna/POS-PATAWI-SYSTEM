const { randomUUID } = require("node:crypto");
const L = require("./local.cjs");

function assertTarget(url, identity) {
  let target;
  try { target = new URL(url); } catch { L.fail("TARGET_URL_REJECTED"); }
  if (target.protocol !== "mysql:" || target.hostname !== "127.0.0.1") L.fail("TARGET_HOST_REJECTED");
  if (target.port !== "3308") L.fail("TARGET_PORT_REJECTED");
  if (target.pathname !== "/patawi_cypress" || target.search || target.hash) L.fail("TARGET_SCHEMA_REJECTED");
  if (decodeURIComponent(target.username) !== L.databaseUser || !target.password) L.fail("TARGET_USER_REJECTED");
  if (identity && (identity.database !== "patawi_cypress" || identity.port !== 3308 || identity.user !== L.databaseUser || !identity.serverUuid || !identity.marker || !identity.dataDirectory)) L.fail("IDENTITY_REJECTED");
  return { host: "127.0.0.1", port: 3308, database: "patawi_cypress", user: L.databaseUser, password: decodeURIComponent(target.password), connectTimeout: 4000, multipleStatements: false, allowPublicKeyRetrieval: true };
}
function assertFlag(env) {
  if (env.PATAWI_CYPRESS_ALLOW_RESET !== "true") L.fail("RESET_NOT_EXPLICITLY_ALLOWED");
}
function normalized(value) { return L.path.resolve(value).toLowerCase().replace(/[\\/]+$/, ""); }
function assertObserved(observed, identity) {
  if (observed.database !== "patawi_cypress") L.fail("CONNECTED_SCHEMA_REJECTED");
  if (Number(observed.port) !== 3308) L.fail("CONNECTED_PORT_REJECTED");
  if (observed.serverUuid !== identity.serverUuid || normalized(observed.dataDirectory) !== normalized(L.data) || normalized(identity.dataDirectory) !== normalized(L.data)) L.fail("CONNECTED_INSTANCE_REJECTED");
  if (observed.currentUser !== `${L.databaseUser}@127.0.0.1`) L.fail("CONNECTED_USER_REJECTED");
}
async function observe(connection) {
  const rows = await connection.query("SELECT DATABASE() AS `database`, @@port AS port, @@server_uuid AS serverUuid, @@datadir AS dataDirectory, CURRENT_USER() AS currentUser");
  return rows[0];
}
async function assertMarker(connection, identity) {
  const rows = await connection.query("SELECT value FROM Setting WHERE `key` = ?", [L.markerKey]);
  if (rows.length !== 1 || rows[0].value !== identity.marker) L.fail("DATABASE_MARKER_REJECTED");
}
async function openGuard({ mutation = false, bootstrap = false, environment, identity: suppliedIdentity } = {}) {
  L.safeRoot();
  const env = environment || L.config();
  const identity = suppliedIdentity || L.readIdentity();
  const options = assertTarget(env.PATAWI_CYPRESS_DATABASE_URL, identity);
  if (mutation) assertFlag(env);
  const localLock = L.acquireLocalLock();
  let connection;
  try {
    connection = await L.driver.createConnection(options);
    assertObserved(await observe(connection), identity);
    const rows = await connection.query("SELECT GET_LOCK(?, 0) AS acquired", [L.lockName]);
    if (Number(rows[0].acquired) !== 1) L.fail("DATABASE_ALREADY_LOCKED");
    const lease = {
      connection, identity, env, options, mutation,
      async check() {
        localLock.assert();
        if (mutation) assertFlag(env);
        assertTarget(env.PATAWI_CYPRESS_DATABASE_URL, identity);
        assertObserved(await observe(connection), identity);
        const lock = await connection.query("SELECT IS_USED_LOCK(?) = CONNECTION_ID() AS owned", [L.lockName]);
        if (Number(lock[0].owned) !== 1) L.fail("DATABASE_LOCK_LOST");
        if (bootstrap) {
          const disk = L.readIdentity();
          if (disk.phase !== "bootstrap" || disk.marker !== identity.marker || disk.serverUuid !== identity.serverUuid) L.fail("BOOTSTRAP_MARKER_REJECTED");
          const tables = await connection.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'patawi_cypress'");
          if (tables.length) L.fail("BOOTSTRAP_REQUIRES_EMPTY_SCHEMA");
        } else {
          if (identity.phase !== "ready") L.fail("DATABASE_NOT_READY");
          await assertMarker(connection, identity);
        }
      },
      async close() {
        try { await connection.query("SELECT RELEASE_LOCK(?)", [L.lockName]); }
        finally { try { await connection.end(); } finally { localLock.release(); } }
      },
    };
    await lease.check();
    return lease;
  } catch (error) {
    if (connection) await connection.end().catch(() => {});
    localLock.release();
    if (error.code && /^[A-Z_]+$/.test(error.code) && !error.code.startsWith("ER_")) throw error;
    L.fail("DATABASE_GUARD_CONNECTION_REJECTED");
  }
}
async function guardedOperation(callback, options = {}) {
  const lease = await openGuard({ ...options, mutation: true });
  try { await lease.check(); return await callback(lease); }
  finally { await lease.close(); }
}
function nextEnvironment(lease) {
  if (!lease.mutation) L.fail("MUTATION_LEASE_REQUIRED");
  // Called only with an active exclusive lease; never inherited from application DATABASE_URL.
  return lease.check().then(() => ({ ...process.env, DATABASE_URL: lease.env.PATAWI_CYPRESS_DATABASE_URL, SESSION_SECRET: lease.env.PATAWI_CYPRESS_SESSION_SECRET }));
}
function bootstrapIdentity(serverUuid) {
  return { version: 1, database: "patawi_cypress", port: 3308, user: L.databaseUser, serverUuid, dataDirectory: L.data, marker: `cypress:${randomUUID()}`, phase: "bootstrap" };
}
module.exports = { assertTarget, assertFlag, assertObserved, observe, assertMarker, openGuard, guardedOperation, nextEnvironment, bootstrapIdentity };
