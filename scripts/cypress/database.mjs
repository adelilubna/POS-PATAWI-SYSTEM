import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
const require = createRequire(import.meta.url);
const L = require("./database/local.cjs");
const I = require("./database/instance.cjs");
const O = require("./database/operations.cjs");
const V = require("./database/verify.cjs");
const allowed = ["provision", "status", "seed", "reset", "cleanup", "migrate", "verify", "validate-lifecycle", "start", "stop"];
const action = process.argv[2];
const started = performance.now();
try {
  if (process.argv.length !== 3 || !allowed.includes(action)) L.fail("UNKNOWN_DATABASE_COMMAND");
  let result;
  if (action === "provision") {
    await I.provision();
    const migration = await O.migrate({ bootstrap: true });
    await O.fixture("seed");
    result = { migration, ...(await O.status()) };
  } else if (action === "status") result = await O.status();
  else if (["seed", "reset", "cleanup"].includes(action)) result = await O.fixture(action);
  else if (action === "migrate") result = await O.migrate({ bootstrap: L.readIdentity().phase === "bootstrap" });
  else if (action === "verify") result = await V.safety();
  else if (action === "validate-lifecycle") result = await V.lifecycle();
  else { await I[action](); result = { instance: action === "start" ? "started" : "stopped", port: 3308 }; }
  const report = { stage: 2, action, status: "PASS", durationMs: Math.round(performance.now() - started), ...result };
  const directory = L.path.join(L.project, "artifacts/cypress/stage2-database");
  L.fs.mkdirSync(directory, { recursive: true });
  L.fs.writeFileSync(L.path.join(directory, `${action}.json`), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  // Do not print driver/Prisma errors: they may contain a URL or password.
  const code = error.code && /^[A-Z][A-Z0-9_]+$/.test(error.code) ? error.code : "DATABASE_STAGE_2_FAILED";
  console.error(JSON.stringify({ stage: 2, action, status: "FAIL", code, durationMs: Math.round(performance.now() - started), note: "Stopped; no fallback database is used. Inspect local private instance logs if needed." }, null, 2));
  process.exitCode = 1;
}
