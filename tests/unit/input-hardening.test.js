import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBoolean, parseDecimal, parseInteger, parseOptionalEmail, parsePagination } from "../../lib/validations/master-data.js";
import { validateLoginInput } from "../../lib/validations/auth.js";

test("explicit invalid boolean values cannot silently reactivate or deactivate records", () => {
  for (const input of [null, 0, 1, [], {}, "yes", "false "]) assert.throws(() => parseBoolean(input, true), TypeError);
  assert.equal(parseBoolean(undefined, true), true);
  assert.equal(parseBoolean(false, true), false);
  assert.equal(parseBoolean("false", true), false);
});

test("money and quantities respect database precision and integer limits", () => {
  for (const input of [0.001, 0.000001, 10000000000]) assert.throws(() => parseDecimal(input, "Harga"), TypeError);
  assert.equal(parseDecimal("9999999999.99", "Harga"), 9999999999.99);
  assert.equal(parseDecimal("18000.50", "Harga"), 18000.5);
  assert.throws(() => parseInteger(2147483648, "Stok"), TypeError);
  assert.equal(parseInteger(2147483647, "Stok"), 2147483647);
  assert.throws(() => parsePagination({ page: String(Number.MAX_SAFE_INTEGER), pageSize: "50" }), TypeError);
});

test("malformed email and oversized login passwords are rejected without changing legacy logins", () => {
  for (const email of ["x@", "a b@example.com", "a@example", "a@@example.com"]) {
    assert.throws(() => parseOptionalEmail(email), TypeError);
    assert.equal(validateLoginInput({ email, password: "Legacy8!" }).success, false);
  }
  assert.equal(parseOptionalEmail(null), null);
  assert.equal(validateLoginInput({ email: "legacy@example.test", password: "Legacy8!" }).success, true);
  assert.equal(validateLoginInput({ email: "legacy@example.test", password: "x".repeat(73) }).success, false);
  assert.equal(validateLoginInput({ email: "legacy@example.test", password: "\u00e9".repeat(37) }).success, false);
});
