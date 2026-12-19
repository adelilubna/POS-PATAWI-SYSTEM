import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

const prisma = {};
mock.module("../../lib/database/prisma.js", { namedExports: { prisma } });
const { checkoutPos, getPosCatalog, cancelSavedBill } = await import("../../services/pos-service.js");
const { listCustomers } = await import("../../services/customer-service.js");
const { recordInventoryMovement } = await import("../../services/inventory-service.js");

let state;
beforeEach(() => {
  state = {
    bill: null,
    existing: null,
    created: null,
    tableUpdates: [],
    claims: [],
    claimDeletes: [],
    transactions: [],
    products: [{ id: "coffee", name: "Coffee", price: 18000, costPrice: 5000, trackStock: false }],
  };
  Object.assign(prisma, {
    $transaction: async (callback, options) => {
      state.transactions.push(options);
      return callback(prisma);
    },
    transaction: {
      findUnique: async () => state.existing,
      findFirst: async () => null,
      create: async ({ data }) => {
        state.created = data;
        return { id: "transaction", ...data };
      },
    },
    savedBill: {
      findFirst: async ({ where }) => where.tableId ? null : state.bill,
      update: async ({ data }) => { state.billUpdate = data; },
    },
    product: { findMany: async () => state.products, findUnique: async () => state.products[0] },
    setting: { findMany: async () => [] },
    diningTable: {
      findUnique: async ({ where }) => ({ id: where.id, active: true, status: "AVAILABLE" }),
      update: async (args) => { state.tableUpdates.push(args); },
    },
    tableClaim: {
      create: async (args) => { state.claims.push(args); },
      deleteMany: async (args) => { state.claimDeletes.push(args); },
    },
    $queryRaw: async () => [{ id: "table-a", active: true, status: "OCCUPIED" }],
    inventory: {
      update: async (args) => { state.inventoryUpdate = args; },
      updateMany: async (args) => { state.reservation = args; return { count: 1 }; },
    },
    inventoryMovement: { create: async (args) => { state.movement = args.data; } },
    customer: {
      findMany: async ({ skip, take }) => Array.from({ length: 5 }, (_, i) => ({
        id: `customer-${i}`, name: `Customer ${i}`, _count: { transactions: 0, savedBills: 0 },
      })).slice(skip, skip + take),
      count: async () => 5,
    },
  });
});

function order(overrides = {}) {
  return {
    idempotencyKey: "request-key", cashierId: "cashier", cashierName: "Cashier",
    customerId: "walk-in", tableId: null, orderType: "TAKE_AWAY",
    items: [{ productId: "coffee", quantity: 2, note: "Less sugar" }],
    discount: null, paymentMethod: "CASH", paidAmount: 50000,
    paymentConfirmed: true, savedBillId: "bill", allowAnyCashier: false,
    ...overrides,
  };
}

function savedBill(overrides = {}) {
  return {
    id: "bill", tableId: null, orderType: "TAKE_AWAY", customerId: null,
    discountType: null, note: "Original note",
    items: [{ productId: "coffee", quantity: 1, note: "Old note" }],
    ...overrides,
  };
}

test("checkout applies edited quantities, customer, discount and item notes", async () => {
  state.bill = savedBill();
  const result = await checkoutPos(order({
    customerId: "new-customer", discount: { name: "Promo", type: "FIXED", value: 1000 },
  }));
  assert.equal(result.totalAmount, 35000);
  assert.equal(state.created.customerId, "new-customer");
  assert.equal(state.created.items.create[0].quantity, 2);
  assert.equal(state.created.items.create[0].note, "Less sugar");
  assert.equal(state.created.note, "Original note");
  assert.equal(state.billUpdate.status, "CHECKED_OUT");
});

test("changing a saved Dine In order to Take Away releases its old table", async () => {
  state.bill = savedBill({ tableId: "table-a", orderType: "DINE_IN" });
  await checkoutPos(order());
  assert.equal(state.created.orderType, "TAKE_AWAY");
  assert.equal(state.created.tableId, null);
  assert.deepEqual(state.tableUpdates, [{ where: { id: "table-a" }, data: { status: "AVAILABLE" } }]);
  assert.equal(state.claims.length, 0);
});

test("moving a saved order claims the new table and releases both after payment", async () => {
  state.bill = savedBill({ tableId: "table-a", orderType: "DINE_IN" });
  await checkoutPos(order({ orderType: "DINE_IN", tableId: "table-b" }));
  assert.equal(state.created.tableId, "table-b");
  assert.equal(state.claims[0].data.tableId, "table-b");
  assert.ok(state.tableUpdates.some(({ where, data }) => where.id === "table-a" && data.status === "AVAILABLE"));
  assert.ok(state.tableUpdates.some(({ where, data }) => where.id === "table-b" && data.status === "AVAILABLE"));
  assert.ok(state.claimDeletes.some(({ where }) => where.claimKey === "request-key" && where.tableId === "table-b"));
});

test("paying an unchanged saved table uses its existing occupancy", async () => {
  state.bill = savedBill({ tableId: "table-a", orderType: "DINE_IN" });
  await checkoutPos(order({ orderType: "DINE_IN", tableId: "table-a" }));
  assert.equal(state.claims.length, 0);
  assert.equal(state.created.tableId, "table-a");
  assert.equal(state.tableUpdates.at(-1).data.status, "AVAILABLE");
});

test("idempotency keys cannot expose another cashier's transaction", async () => {
  state.existing = { id: "other-transaction", cashierId: "other-cashier" };
  await assert.rejects(checkoutPos(order()), /kasir lain/);
  assert.equal(state.created, null);
});

test("the same cashier can safely replay a completed checkout", async () => {
  state.existing = { id: "original", cashierId: "cashier", transactionNumber: "P001", totalAmount: 18000, changeAmount: 2000 };
  const result = await checkoutPos(order());
  assert.equal(result.id, "original");
  assert.equal(result.idempotent, true);
  assert.equal(state.created, null);
});

test("cancelling a saved bill uses serializable isolation", async () => {
  state.bill = savedBill();
  await cancelSavedBill({ billId: "bill", cashierId: "cashier" });
  assert.equal(state.transactions[0].isolationLevel, "Serializable");
  assert.equal(state.billUpdate.status, "CANCELLED");
});

test("customer pagination does not overlap when a search excludes Walk-in", async () => {
  const first = await listCustomers({ search: "Alice", page: 1, pageSize: 2, skip: 0 });
  const second = await listCustomers({ search: "Alice", page: 2, pageSize: 2, skip: 2 });
  assert.deepEqual(first.customers.map(({ id }) => id), ["customer-0", "customer-1"]);
  assert.deepEqual(second.customers.map(({ id }) => id), ["customer-2", "customer-3"]);
  assert.equal(second.pagination.total, 5);
});

test("customer pagination consistently includes Walk-in in total counts", async () => {
  const first = await listCustomers({ search: "", page: 1, pageSize: 2, skip: 0 });
  const second = await listCustomers({ search: "", page: 2, pageSize: 2, skip: 2 });
  assert.equal(first.customers[0].id, "walk-in");
  assert.deepEqual(second.customers.map(({ id }) => id), ["customer-1", "customer-2"]);
  assert.equal(first.pagination.total, 6);
  assert.deepEqual(second.pagination, { page: 2, pageSize: 2, total: 6, totalPages: 3 });
});

test("inactive customers do not include the active Walk-in entry", async () => {
  const result = await listCustomers({ active: false, page: 1, pageSize: 2, skip: 0 });
  assert.equal(result.customers.length, 2);
  assert.ok(result.customers.every(({ id }) => id !== "walk-in"));
  assert.equal(result.pagination.total, 5);
});

test("stock movements use serializable isolation and preserve reserved stock", async () => {
  state.products = [{ id: "coffee", trackStock: true, inventory: { id: "inventory", quantity: 10, reservedQuantity: 4 } }];
  await assert.rejects(recordInventoryMovement({ productId: "coffee", actorId: "owner", operation: "RETURN", quantity: 7 }), /direservasi/);
  assert.equal(state.inventoryUpdate, undefined);
  await recordInventoryMovement({ productId: "coffee", actorId: "owner", operation: "RESTOCK", quantity: 3 });
  assert.equal(state.transactions.at(-1).isolationLevel, "Serializable");
  assert.equal(state.inventoryUpdate.data.quantity, 13);
  assert.equal(state.movement.quantityDelta, 3);
});

test("catalog returns zero stock rather than NaN for missing inventory", async () => {
  prisma.product.findMany = async () => [{ ...state.products[0], trackStock: true, images: [] }];
  prisma.category = { findMany: async () => [] };
  prisma.diningTable.findMany = async () => [];
  const catalog = await getPosCatalog();
  assert.equal(catalog.products[0].stockQuantity, 0);
});

test("cash sale reduces tracked stock and records net payment rather than tendered cash", async () => {
  state.products = [{ ...state.products[0], trackStock: true, inventory: { id: "inventory", quantity: 3, reservedQuantity: 0 } }];
  await checkoutPos(order({ savedBillId: null, customerName: "Guest" }));
  assert.equal(state.inventoryUpdate.data.quantity, 1);
  assert.equal(state.created.customerName, "Guest");
  assert.equal(state.created.payments.create.amount, 36000);
  assert.equal(state.created.paidAmount, 50000);
  assert.equal(state.movement.quantityDelta, -2);
});

test("QRIS creates only a pending reservation, not a paid sale", async () => {
  state.products = [{ ...state.products[0], trackStock: true, inventory: { id: "inventory", quantity: 3, reservedQuantity: 0 } }];
  const result = await checkoutPos(order({ savedBillId: null, paymentMethod: "QRIS", paymentPending: true, paymentConfirmed: false, paidAmount: 0, gatewayOrderId: "remote-order" }));
  assert.equal(result.status, "PENDING");
  assert.equal(state.created.paidAt, null);
  assert.equal(state.created.payments.create.status, "PENDING");
  assert.equal(state.reservation.data.reservedQuantity.increment, 2);
  assert.equal(state.inventoryUpdate, undefined);
  assert.equal(state.movement, undefined);
});

test("checkout cannot consume already-reserved stock or trust a QRIS checkbox", async () => {
  state.products = [{ ...state.products[0], trackStock: true, inventory: { id: "inventory", quantity: 3, reservedQuantity: 2 } }];
  await assert.rejects(checkoutPos(order({ savedBillId: null })), /Stok/);
  await assert.rejects(checkoutPos(order({ savedBillId: null, paymentMethod: "QRIS", paymentConfirmed: true })), /Midtrans/);
  assert.equal(state.created, null);
});

test("a QRIS idempotency key cannot be reused for Cash checkout", async () => {
  state.existing = { id: "pending", cashierId: "cashier", gatewayOrderId: "midtrans-order", status: "PENDING" };
  await assert.rejects(checkoutPos(order({ savedBillId: null })), /metode pembayaran lain/);
  assert.equal(state.created, null);
});
