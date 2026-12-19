import assert from "node:assert/strict";
import { test } from "node:test";

import {
  parseDecimal,
  parseInteger,
  parsePagination,
} from "../../lib/validations/master-data.js";

for (const value of [true, false, [], [1], {}, "", "   ", null, undefined]) {
  test(`rejects nonnumeric input ${JSON.stringify(value)}`, () => {
    assert.throws(() => parseDecimal(value, "Harga"), TypeError);
    assert.throws(() => parseInteger(value, "Jumlah"), TypeError);
  });
}

test("accepts numeric values and rejects nonfinite or fractional quantities", () => {
  assert.equal(parseDecimal("18000.50", "Harga"), 18000.5);
  assert.equal(parseInteger("2", "Jumlah"), 2);
  assert.equal(parseDecimal(0, "Harga"), 0);
  assert.throws(() => parseInteger(1.5, "Jumlah"), TypeError);
  assert.throws(() => parseInteger(Number.MAX_SAFE_INTEGER + 1, "Jumlah"), TypeError);
  assert.throws(() => parseDecimal(Infinity, "Harga"), TypeError);
  assert.throws(() => parseDecimal(-1, "Harga"), TypeError);
  assert.throws(() => parseInteger(0, "Jumlah", { minimum: 1 }), TypeError);
});

test("pagination rejects coerced or unsafe page numbers and limits page size", () => {
  assert.deepEqual(parsePagination({ page: true, pageSize: [] }), {
    page: 1, pageSize: 10, skip: 0,
  });
  assert.deepEqual(parsePagination({ page: "2", pageSize: "100" }), {
    page: 2, pageSize: 50, skip: 50,
  });
});
