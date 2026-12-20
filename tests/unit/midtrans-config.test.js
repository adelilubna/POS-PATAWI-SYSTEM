import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { getMidtransConfig, midtransRequest } from "../../lib/payments/midtrans.js";
import { isMidtransKeyConfigured } from "../../lib/payments/key-format.js";

const names = ["MIDTRANS_SERVER_KEY", "MIDTRANS_CLIENT_KEY", "MIDTRANS_IS_PRODUCTION"];
const originalFetch = globalThis.fetch;
let previous, requests;

beforeEach(() => {
  previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  process.env.MIDTRANS_SERVER_KEY = "Mid-server-unit-test-only";
  process.env.MIDTRANS_CLIENT_KEY = "Mid-client-unit-test-only";
  process.env.MIDTRANS_IS_PRODUCTION = "false";
  requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return new Response(JSON.stringify({ token: "unit-test-token" }), { status: 201 });
  };
});
afterEach(() => {
  for (const name of names) {
    if (previous[name] === undefined) delete process.env[name];
    else process.env[name] = previous[name];
  }
  globalThis.fetch = originalFetch;
});

test("Sandbox accepts keys without the SB prefix", () => {
  const config = getMidtransConfig();
  assert.equal(config.serverKey, "Mid-server-unit-test-only");
  assert.equal(config.clientKey, "Mid-client-unit-test-only");
});
test("legacy SB-prefixed keys still work", () => {
  process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-unit-test-only";
  process.env.MIDTRANS_CLIENT_KEY = "SB-Mid-client-unit-test-only";
  assert.equal(getMidtransConfig().serverKey, "SB-Mid-server-unit-test-only");
});
test("format does not select an environment and keys are trimmed at runtime", () => {
  process.env.MIDTRANS_SERVER_KEY = "  opaque-server-CHANGE-value  ";
  process.env.MIDTRANS_CLIENT_KEY = "  opaque-client-REPLACE-value  ";
  const config = getMidtransConfig();
  assert.equal(config.serverKey, "opaque-server-CHANGE-value");
  assert.equal(config.clientKey, "opaque-client-REPLACE-value");
  assert.equal(isMidtransKeyConfigured(config.clientKey), true);
});
test("Sandbox mode is parsed independently of key format", () => {
  process.env.MIDTRANS_IS_PRODUCTION = " FALSE ";
  assert.ok(getMidtransConfig());
  delete process.env.MIDTRANS_IS_PRODUCTION;
  assert.ok(getMidtransConfig());
});
test("production and invalid mode values are rejected before making any request", async () => {
  for (const value of ["true", " TRUE ", "0", "invalid"]) {
    process.env.MIDTRANS_IS_PRODUCTION = value;
    await assert.rejects(midtransRequest("/transactions", { snap: true, body: {} }), { status: 503 });
  }
  assert.equal(requests.length, 0);
});
test("only blank values and explicit example placeholders are rejected", () => {
  for (const value of ["", "  ", "REPLACE_ME", "Mid-server-REPLACE_ME", "SB-Mid-client-REPLACE_ME", "Mid-client-CHANGE_ME", "YOUR_SERVER_KEY"]) {
    assert.equal(isMidtransKeyConfigured(value), false);
    process.env.MIDTRANS_SERVER_KEY = value;
    assert.throws(() => getMidtransConfig(), { status: 503 });
  }
});
test("missing Client Key is rejected without echoing the Server Key", () => {
  delete process.env.MIDTRANS_CLIENT_KEY;
  assert.throws(() => getMidtransConfig(), (error) => error.status === 503 && !error.message.includes("unit-test-only"));
});
test("prefix-free keys use Sandbox Snap with server-side Basic authentication", async () => {
  const result = await midtransRequest("/transactions", { snap: true, body: { transaction_details: { order_id: "test-order", gross_amount: 25000 } } });
  assert.equal(result.token, "unit-test-token");
  assert.equal(requests[0].url, "https://app.sandbox.midtrans.com/snap/v1/transactions");
  assert.equal(requests[0].options.headers.Authorization, "Basic " + Buffer.from("Mid-server-unit-test-only:").toString("base64"));
});
test("prefix-free keys use Sandbox Core for status checks", async () => {
  await midtransRequest("/test-order/status");
  assert.equal(requests[0].url, "https://api.sandbox.midtrans.com/v2/test-order/status");
  assert.equal(requests[0].options.method, "GET");
});
test("provider errors do not echo credentials or provider response details", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error_messages: ["sensitive-provider-detail"] }), { status: 401 });
  await assert.rejects(midtransRequest("/transactions", { snap: true, body: {} }), (error) => {
    assert.equal(error.status, 401);
    assert.match(error.message, /Server Key \(401\)/);
    assert.equal(error.message.includes("unit-test-only"), false);
    assert.equal(error.message.includes("sensitive-provider-detail"), false);
    return true;
  });
});

test("missing API permission returns specific guidance without provider details", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error_messages: ["sensitive-provider-detail"] }), { status: 403 });
  await assert.rejects(midtransRequest("/transactions", { snap: true, body: {} }), (error) => {
    assert.equal(error.status, 403);
    assert.match(error.message, /Snap Checkout Write dan Core API Read/);
    assert.equal(error.message.includes("sensitive-provider-detail"), false);
    assert.equal(error.message.includes("unit-test-only"), false);
    return true;
  });
});
