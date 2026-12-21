import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const collection = JSON.parse(fs.readFileSync("postman/PATAWI-POS.postman_collection.json", "utf8"));
const environment = JSON.parse(fs.readFileSync("postman/PATAWI-Local.example.postman_environment.json", "utf8"));
assert.equal(collection.info.schema, "https://schema.getpostman.com/json/collection/v2.1.0/collection.json");
assert.equal(environment._postman_variable_scope, "environment");
assert.equal(collection.auth.type, "noauth");
const keys = new Set(environment.values.map(v => v.key));
assert.equal(keys.size, environment.values.length);
for (const name of ["ownerPassword", "cashierPassword"]) {
  assert.equal(environment.values.find(v => v.key === name).value, "");
}
const expected = new Set();
function scan(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) scan(file);
    else if (entry.name === "route.js") {
      const route = "/" + path.dirname(file).split(path.sep).join("/");
      for (const match of fs.readFileSync(file,"utf8").matchAll(/export async function (GET|POST|PATCH|DELETE|PUT|HEAD|OPTIONS)\(/g)) expected.add(match[1] + " " + route);
    }
  }
}
scan("app/api");
const actual = new Set();
let requests = 0;
function checkScripts(events) {
  for (const event of events || []) new vm.Script("(function () {\n" + event.script.exec.join("\n") + "\n})");
}
checkScripts(collection.event);
function inspect(items) {
  for (const item of items) {
    if (item.item) { inspect(item.item); continue; }
    requests++;
    const request = item.request;
    assert.ok(request && typeof request.url === "string");
    const route = request.url.replace("{{baseUrl}}", "").split("?")[0].replace(/\{\{[^}]+\}\}/g,"[id]");
    actual.add(request.method + " /app" + route);
    assert.ok(expected.has(request.method + " /app" + route), "Unknown route: " + request.method + " " + route);
    if (request.body?.mode === "raw") JSON.parse(request.body.raw);
    checkScripts(item.event);
    for (const match of JSON.stringify(request).matchAll(/\{\{([^}]+)\}\}/g)) {
      if (!match[1].startsWith("$")) assert.ok(keys.has(match[1]), "Undefined environment variable: " + match[1]);
    }
  }
}
inspect(collection.item);
for (const method of expected) assert.ok(actual.has(method), "Missing API request: " + method);
console.log(JSON.stringify({ result: "passed", requests, coveredApiMethods: actual.size, routeMethods: expected.size, environmentVariables: keys.size, publicLoginPasswords: "empty" }));
