const net = require("node:net");
const { spawn, spawnSync } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const L = require("./local.cjs");
const G = require("./guard.cjs");

async function assertPortFree() {
  await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", () => reject(Object.assign(new Error("TEST_PORT_3308_BUSY"), { code: "TEST_PORT_3308_BUSY" })));
    server.listen({ host: "127.0.0.1", port: 3308, exclusive: true }, () => server.close(resolve));
  });
}
function generatedUuid() {
  const match = L.fs.readFileSync(L.path.join(L.data, "auto.cnf"), "utf8").match(/^server-uuid=([a-f0-9-]+)$/m);
  if (!match) L.fail("GENERATED_INSTANCE_UUID_MISSING");
  return match[1];
}
function launch() {
  L.safeRoot();
  const fd = L.fs.openSync(L.path.join(L.root, "server-console.log"), "a");
  const args = ["--no-defaults", `--basedir=${L.mysqlHome}`, `--datadir=${L.data}`, "--port=3308", "--bind-address=127.0.0.1", "--mysqlx=0", "--skip-log-bin", "--innodb-buffer-pool-size=64M", `--pid-file=${L.path.join(L.root, "mysqld.pid")}`, `--log-error=${L.path.join(L.root, "mysql-error.log")}`, "--local-infile=0", "--secure-file-priv=NULL"];
  const child = spawn(L.mysqld, args, { detached: true, windowsHide: true, stdio: ["ignore", fd, fd] });
  child.on("error", () => {});
  child.unref();
  L.fs.closeSync(fd);
}
async function adminConnection(password) {
  let connection;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { connection = await L.driver.createConnection({ host: "127.0.0.1", port: 3308, user: "root", password, connectTimeout: 1000, multipleStatements: false, allowPublicKeyRetrieval: true }); break; }
    catch { await delay(500); }
  }
  if (!connection) L.fail("TEST_INSTANCE_START_OR_LOGIN_FAILED");
  const identity = await G.observe(connection);
  const normalize = value => L.path.resolve(value).toLowerCase().replace(/[\\/]+$/, "");
  if (Number(identity.port) !== 3308 || normalize(identity.dataDirectory) !== normalize(L.data) || identity.serverUuid !== generatedUuid() || !identity.currentUser.startsWith("root@")) {
    await connection.end(); L.fail("PROVISION_INSTANCE_IDENTITY_REJECTED");
  }
  return connection;
}
async function provision() {
  G.assertFlag(process.env);
  L.safeRoot();
  if (!L.fs.existsSync(L.mysqld)) L.fail("MYSQL_EXECUTABLE_MISSING");
  await assertPortFree();
  L.createPrivateRoot();
  const lock = L.acquireLocalLock();
  let admin;
  try {
    const secrets = L.freshSecrets();
    L.writeSecrets(secrets);
    L.fs.mkdirSync(L.data);
    const result = spawnSync(L.mysqld, ["--no-defaults", "--initialize-insecure", `--basedir=${L.mysqlHome}`, `--datadir=${L.data}`, "--console"], { encoding: "utf8", windowsHide: true, timeout: 90000 });
    L.fs.writeFileSync(L.path.join(L.root, "initialize.log"), (result.stdout || "") + (result.stderr || ""));
    if (result.error || result.status !== 0) L.fail("TEST_INSTANCE_INITIALIZE_FAILED");
    launch();
    admin = await adminConnection("");
    lock.assert();
    G.assertFlag(process.env);
    // Empty root password exists only during this new loopback-only bootstrap.
    await admin.query("ALTER USER CURRENT_USER() IDENTIFIED BY ?", [secrets.rootPassword]);
    const schemas = await admin.query("SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'patawi_cypress'");
    if (schemas.length) L.fail("PROVISION_SCHEMA_ALREADY_EXISTS");
    await admin.query("CREATE DATABASE patawi_cypress CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    const target = G.assertTarget(secrets.PATAWI_CYPRESS_DATABASE_URL);
    await admin.query("CREATE USER 'patawi_cypress_runner'@'127.0.0.1' IDENTIFIED BY ?", [target.password]);
    await admin.query("GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON patawi_cypress.* TO 'patawi_cypress_runner'@'127.0.0.1'");
    L.writeIdentity(G.bootstrapIdentity(generatedUuid()));
  } finally {
    if (admin) await admin.end();
    lock.release();
  }
}
async function start() {
  G.assertFlag(process.env);
  const identity = L.readIdentity();
  if (identity.phase !== "ready" || identity.serverUuid !== generatedUuid()) L.fail("START_IDENTITY_REJECTED");
  G.assertTarget(L.config().PATAWI_CYPRESS_DATABASE_URL, identity);
  const lock = L.acquireLocalLock();
  try { await assertPortFree(); launch(); const admin = await adminConnection(L.readSecrets().rootPassword); await admin.end(); }
  finally { lock.release(); }
  const lease = await G.openGuard();
  await lease.close();
}
async function stop() {
  const lease = await G.openGuard({ mutation: true });
  let admin;
  try {
    await lease.check();
    admin = await adminConnection(L.readSecrets().rootPassword);
    await admin.query("SHUTDOWN");
  } finally {
    if (admin) await admin.end().catch(() => {});
    // SHUTDOWN closes the lease connection; local ownership must still be released.
    await lease.close().catch(error => { if (error.code === "RUNNER_LOCK_LOST") throw error; });
  }
}
module.exports = { provision, start, stop };
