import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeApiError, ApiError } from "../../lib/api/errors.js";
import { isTrustedApiRequest } from "../../lib/api/request-origin.js";

const url = "http://192.168.56.1:3000/api/owner/users";
const request = (headers = {}, method = "POST", target = url) =>
  new Request(target, { method, headers });

test("API writes accept same-origin browsers and Postman without Origin", () => {
  assert.equal(isTrustedApiRequest(request()), true);
  assert.equal(isTrustedApiRequest(request({ origin: "http://192.168.56.1:3000" })), true);
  assert.equal(isTrustedApiRequest(request({ "sec-fetch-site": "same-origin" })), true);
});

test("API writes reject foreign, null, malformed and same-site browser origins", () => {
  for (const origin of ["https://evil.example", "null", "broken", "http://192.168.56.1:3001"]) {
    assert.equal(isTrustedApiRequest(request({ origin })), false);
  }
  for (const site of ["cross-site", "same-site"]) {
    assert.equal(isTrustedApiRequest(request({ "sec-fetch-site": site })), false);
  }
  assert.equal(isTrustedApiRequest(request({ origin: "https://evil.example" }, "PATCH")), false);
  assert.equal(isTrustedApiRequest(request({ origin: "https://evil.example" }, "DELETE")), false);
});

test("safe reads and the independently verified Midtrans notification remain available", () => {
  assert.equal(isTrustedApiRequest(request({ origin: "https://example.com" }, "GET")), true);
  assert.equal(isTrustedApiRequest(request({ origin: "https://example.com" }, "POST",
    "http://192.168.56.1:3000/api/payments/midtrans/notification")), true);
  assert.equal(isTrustedApiRequest(request({ origin: "https://example.com" }, "POST",
    "http://192.168.56.1:3000/api/payments/midtrans/notification/other")), false);
});

test("database errors expose useful status codes without leaking SQL or connection details", () => {
  for (const [code, status] of [["P2002",409],["P2003",409],["P2025",404],["P2034",409],["P2000",400],["P2020",400]]) {
    const result = normalizeApiError(Object.assign(new Error("SECRET SQL mysql://user:password@host/db"), { code }), 400);
    assert.equal(result.status, status);
    assert.doesNotMatch(result.message, /SECRET|password|mysql|SQL/);
  }
  for (const error of [
    Object.assign(new Error("SECRET"), { code: "ECONNREFUSED" }),
    Object.assign(new Error("SECRET"), { name: "PrismaClientValidationError" }),
    Object.assign(new Error("SECRET"), { code: "ER_ACCESS_DENIED_ERROR" }),
  ]) {
    const result = normalizeApiError(error, 400);
    assert.equal(result.status, 500);
    assert.doesNotMatch(result.message, /SECRET/);
  }
});

test("expected input and domain failures remain readable while internal failures are masked", () => {
  assert.equal(normalizeApiError(new ApiError("Stok dicadangkan.", 409), 400).status, 409);
  assert.equal(normalizeApiError(new TypeError("Nama wajib diisi."), 400).message, "Nama wajib diisi.");
  assert.equal(normalizeApiError(new SyntaxError("SECRET"), 400).message, "Format JSON tidak valid.");
  assert.doesNotMatch(normalizeApiError(new Error("SECRET"), 500).message, /SECRET/);
});

test("normalized Next.js loopback URLs use the actual Host header for origin checks", () => {
  const target = "http://localhost:3000/api/owner/users";
  assert.equal(isTrustedApiRequest(request({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }, "POST", target)), true);
  assert.equal(isTrustedApiRequest(request({ host: "127.0.0.1:3000", origin: "http://localhost:3000" }, "POST", target)), false);
  assert.equal(isTrustedApiRequest(request({ host: "127.0.0.1:3000", origin: "https://evil.example", "x-forwarded-host": "evil.example" }, "POST", target)), false);
});
