import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePosOrder } from "../../lib/validations/pos.js";
import { menuCategories } from "../../prisma/menu-data.js";
import { withTransactionRetry } from "../../lib/database/transaction.js";

const order = { idempotencyKey: "unique", orderType: "TAKE_AWAY", items: [{ productId: "coffee", quantity: 1 }] };
test("POS rejects duplicate product lines and invalid quantities", () => {
  assert.throws(() => parsePosOrder({ ...order, items: [...order.items, ...order.items] }), /duplikat/);
  for (const quantity of [0, -1, 1.2, true, {}, 1001]) {
    assert.throws(() => parsePosOrder({ ...order, items: [{ productId: "coffee", quantity }] }));
  }
});
test("POS validates customer name, Dine In table, discount and empty cart", () => {
  assert.equal(parsePosOrder({ ...order, customerName: "  Patawi Guest " }).customerName, "Patawi Guest");
  assert.throws(() => parsePosOrder({ ...order, orderType: "DINE_IN" }), /meja/);
  assert.throws(() => parsePosOrder({ ...order, discount: { type: "PERCENTAGE", value: 101 } }), /100%/);
  assert.throws(() => parsePosOrder({ ...order, items: [] }));
});
test("menu seed contains all 33 unique SKUs in the requested six categories", () => {
  const products = menuCategories.flatMap((category) => category.products);
  assert.equal(products.find((product) => product.sku === "PTW-03-03").name, "Catua\u00ed");
  assert.equal(products.length, 33);
  assert.equal(new Set(products.map((product) => product.sku)).size, 33);
  assert.deepEqual(menuCategories.map((category) => category.name), ["Coffee-Free", "Frappe Drink", "Refreshing Coffee", "Cheesecake", "Slice Cake", "Cake & Pastry"]);
  assert.equal(products.find((product) => product.name === "Jawa").price, 25000);
  assert.equal(products.find((product) => product.name === "Jawa").stock, 50);
  assert.equal(products.find((product) => product.name === "Croissant Beef").stock, 12);
});
test("transaction retries deadlocks and unique collisions but not validation errors", async () => {
  let calls = 0;
  const result = await withTransactionRetry(() => {
    calls++;
    if (calls < 3) throw Object.assign(new Error("conflict"), { code: "P2034" });
    return "done";
  });
  assert.equal(result, "done");
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(withTransactionRetry(() => { calls++; throw new TypeError("Invalid"); }));
  assert.equal(calls, 1);
});
