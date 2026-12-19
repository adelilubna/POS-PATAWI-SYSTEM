const fs = require("node:fs");
const path = require("node:path");
const { getSettings } = require("./settings.cjs");

function readManifest() {
  const { projectRoot } = getSettings();
  const filename = path.join(projectRoot, "cypress", "cases", "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(filename, "utf8"));
  if (manifest.schemaVersion !== 1 || manifest.stage !== "foundation") {
    throw new Error("Unsupported Cypress manifest version/stage.");
  }
  if (!Array.isArray(manifest.cases) || manifest.cases.length !== 100) {
    throw new Error("Manifest must contain exactly 100 planned application cases.");
  }
  const ids = new Set();
  const counts = { frontend: 0, backend: 0, positive: 0, negative: 0 };
  for (const item of manifest.cases) {
    if (!/^(FE|BE)-\d{3}$/.test(item.id) || ids.has(item.id)) throw new Error("Invalid or duplicate case ID.");
    ids.add(item.id);
    const suite = item.id.startsWith("FE-") ? "frontend" : "backend";
    if (item.suite !== suite || item.implementationStatus !== "planned") throw new Error(`Invalid suite/status: ${item.id}`);
    if (!["positive", "negative"].includes(item.type)) throw new Error(`Invalid case type: ${item.id}`);
    for (const field of ["name", "module", "role"]) {
      if (typeof item[field] !== "string" || !item[field].trim()) throw new Error(`Missing ${field}: ${item.id}`);
    }
    for (const field of ["preconditions", "steps", "expectedResults", "sourceFiles"]) {
      if (!Array.isArray(item[field]) || !item[field].length || item[field].some((v) => typeof v !== "string" || !v.trim())) {
        throw new Error(`Invalid ${field}: ${item.id}`);
      }
    }
    for (const source of item.sourceFiles) {
      const allowed = source === "proxy.js" || /^(app|components|services|lib|prisma)\//.test(source);
      if (!allowed || source.includes("..") || source.includes(".env") || !fs.existsSync(path.join(projectRoot, source)) || !fs.statSync(path.join(projectRoot, source)).isFile()) {
        throw new Error(`Invalid source reference: ${item.id}`);
      }
    }
    if (!Array.isArray(item.requests) || (suite === "backend" && !item.requests.length)) throw new Error(`Missing HTTP contract: ${item.id}`);
    for (const request of item.requests) {
      if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method) || !request.path.startsWith("/api/") || request.path.includes("..")) {
        throw new Error(`Invalid HTTP request metadata: ${item.id}`);
      }
      if (![200, 201, 400, 401, 403, 404, 409].includes(request.expectedStatus)) throw new Error(`Invalid expected HTTP status: ${item.id}`);
      const relativeRoute = request.path.slice(5).replaceAll(":id", "[id]");
      const routeFile = path.join(projectRoot, "app", "api", relativeRoute, "route.js");
      const source = fs.readFileSync(routeFile, "utf8");
      if (!new RegExp(`export async function ${request.method}\\b`).test(source)) throw new Error(`HTTP method not found: ${item.id}`);
    }
    counts[suite] += 1;
    counts[item.type] += 1;
  }
  for (const [prefix, count] of [["FE", 44], ["BE", 56]]) {
    for (let number = 1; number <= count; number += 1) {
      if (!ids.has(`${prefix}-${String(number).padStart(3, "0")}`)) throw new Error("Manifest IDs are incomplete.");
    }
  }
  if (counts.frontend !== 44 || counts.backend !== 56) throw new Error("Incorrect suite totals.");
  return { manifest, counts, total: manifest.cases.length };
}

module.exports = { readManifest };
