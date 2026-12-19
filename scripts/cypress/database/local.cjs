const fs = require("node:fs");
const path = require("node:path");
const { randomBytes, randomUUID } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

const project = path.resolve(__dirname, "../../..");
const root = path.join(process.env.LOCALAPPDATA || "", "PatawiCypress", "mysql-3308");
const data = path.join(root, "data");
const mysqlHome = "C:/laragon/bin/mysql/mysql-8.0.30-winx64";
const mysqld = path.join(mysqlHome, "bin/mysqld.exe");
const markerKey = "__cypress_database_marker";
const lockName = "patawi_cypress_exclusive_runner";
const databaseUser = "patawi_cypress_runner";
const driver = createRequire(require.resolve("@prisma/adapter-mariadb"))("mariadb");
const identityFile = path.join(root, "identity.json");
const vaultFile = path.join(root, "credentials.clixml");
const lockFile = path.join(root, "runner.lock");

function fail(code) { const error = new Error(code); error.code = code; throw error; }
function safeRoot() {
  if (process.platform !== "win32" || !process.env.LOCALAPPDATA) fail("WINDOWS_LOCALAPPDATA_REQUIRED");
  if (path.resolve(root) !== path.resolve(process.env.LOCALAPPDATA, "PatawiCypress/mysql-3308")) fail("UNSAFE_PRIVATE_ROOT");
  let current = root;
  while (true) {
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) fail("REPARSE_PATH_REJECTED");
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
}
function powershell(action, input) {
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(__dirname, "vault.ps1"), "-Action", action, "-Root", root], {
    input: input === undefined ? undefined : JSON.stringify(input), encoding: "utf8", windowsHide: true,
  });
  if (result.error || result.status !== 0) fail("PRIVATE_VAULT_OPERATION_FAILED");
  return result.stdout.trim();
}
function createPrivateRoot() {
  safeRoot();
  if (fs.existsSync(root)) fail("INSTANCE_DIRECTORY_ALREADY_EXISTS");
  powershell("initialize");
}
function readSecrets() {
  safeRoot();
  if (!fs.existsSync(vaultFile)) fail("CYPRESS_VAULT_MISSING");
  return JSON.parse(powershell("read"));
}
function writeSecrets(value) { powershell("write", value); }
function readIdentity() {
  safeRoot();
  if (!fs.existsSync(identityFile)) fail("CYPRESS_IDENTITY_MISSING");
  return JSON.parse(fs.readFileSync(identityFile, "utf8"));
}
function writeIdentity(value) {
  safeRoot();
  fs.writeFileSync(identityFile, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
}
function acquireLocalLock() {
  safeRoot();
  const token = randomUUID();
  let fd;
  try { fd = fs.openSync(lockFile, "wx"); }
  catch (error) { if (error.code === "EEXIST") fail("RUNNER_ALREADY_LOCKED"); throw error; }
  fs.writeFileSync(fd, JSON.stringify({ token, pid: process.pid, createdAt: new Date().toISOString() }));
  fs.closeSync(fd);
  return {
    assert() {
      if (!fs.existsSync(lockFile) || JSON.parse(fs.readFileSync(lockFile, "utf8")).token !== token) fail("RUNNER_LOCK_LOST");
    },
    release() {
      this.assert();
      fs.unlinkSync(lockFile);
    },
  };
}
function config() {
  const saved = readSecrets();
  const env = {};
  for (const key of ["DATABASE_URL", "SESSION_SECRET", "OWNER_PASSWORD", "CASHIER_PASSWORD"]) {
    const name = `PATAWI_CYPRESS_${key}`;
    env[name] = process.env[name] === undefined ? saved[name] : process.env[name];
    if (typeof env[name] !== "string" || !env[name]) fail("CYPRESS_ENVIRONMENT_INCOMPLETE");
  }
  env.PATAWI_CYPRESS_ALLOW_RESET = process.env.PATAWI_CYPRESS_ALLOW_RESET;
  return env;
}
function freshSecrets() {
  const secret = () => randomBytes(32).toString("base64url");
  return {
    rootPassword: secret(),
    PATAWI_CYPRESS_DATABASE_URL: `mysql://${databaseUser}:${secret()}@127.0.0.1:3308/patawi_cypress`,
    PATAWI_CYPRESS_SESSION_SECRET: secret(),
    PATAWI_CYPRESS_OWNER_PASSWORD: secret(),
    PATAWI_CYPRESS_CASHIER_PASSWORD: secret(),
  };
}
module.exports = { fs, path, project, root, data, mysqlHome, mysqld, markerKey, lockName, databaseUser, driver, fail, safeRoot, createPrivateRoot, readSecrets, writeSecrets, readIdentity, writeIdentity, acquireLocalLock, config, freshSecrets };
