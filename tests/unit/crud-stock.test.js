import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
const prisma = {};
mock.module("../../lib/database/prisma.js", { namedExports: { prisma } });
const { updateProduct } = await import("../../services/product-service.js");

let stock, movements, writes, options, conflicts;
beforeEach(() => {
  stock = { id: "inventory", quantity: 10, reservedQuantity: 4 };
  movements = []; writes = []; options = []; conflicts = 0;
  Object.assign(prisma, {
    $transaction: async (work, config) => {
      options.push(config);
      if (conflicts > 0) { conflicts--; throw Object.assign(new Error("retry"), { code: "P2034" }); }
      return work(prisma);
    },
    product: { update: async ({ data }) => ({ id: "product", name: "Coffee", price: 25000, costPrice: 10000, ...data }) },
    inventory: {
      findUnique: async () => ({ ...stock }),
      update: async (args) => { writes.push(args); Object.assign(stock, args.data); },
      updateMany: async (args) => {
        if (args.where.quantity !== stock.quantity || args.where.reservedQuantity !== stock.reservedQuantity) return { count: 0 };
        writes.push(args); Object.assign(stock, args.data); return { count: 1 };
      },
    },
    inventoryMovement: { create: async ({ data }) => { movements.push(data); } },
  });
});

test("product editing cannot reduce physical stock below pending QRIS reservations", async () => {
  await assert.rejects(updateProduct("product", { quantity: 3, actorId: "owner" }), /direservasi/);
  assert.equal(stock.quantity, 10);
  assert.equal(writes.length, 0);
  assert.equal(movements.length, 0);
});

test("stock adjustment preserves reservations and records the exact movement once", async () => {
  await updateProduct("product", { quantity: 6, actorId: "owner" });
  assert.equal(stock.quantity, 6);
  assert.equal(stock.reservedQuantity, 4);
  assert.deepEqual(movements.map(({ quantityBefore, quantityDelta, quantityAfter }) =>
    [quantityBefore, quantityDelta, quantityAfter]), [[10,-4,6]]);
  assert.equal(options[0].isolationLevel, "Serializable");
});

test("a concurrent reservation or sale prevents a stale product stock overwrite", async () => {
  prisma.inventory.findUnique = async () => {
    const old = { ...stock }; stock.reservedQuantity = 7; return old;
  };
  await assert.rejects(updateProduct("product", { quantity: 6, actorId: "owner" }), { status: 409 });
  assert.equal(stock.quantity, 10);
  assert.equal(movements.length, 0);
});

test("serializable conflicts retry the entire product edit and unchanged stock creates no movement", async () => {
  conflicts = 1;
  await updateProduct("product", { quantity: 10, actorId: "owner" });
  assert.equal(options.length, 2);
  assert.equal(movements.length, 0);
});

test("negative or oversized stock values are rejected before any database update", async () => {
  for (const quantity of [-1, 2147483648, true, 1.5]) {
    await assert.rejects(updateProduct("product", { quantity, actorId: "owner" }), TypeError);
  }
  assert.equal(options.length, 0);
});
