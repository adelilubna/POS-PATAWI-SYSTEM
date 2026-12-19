import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

const prisma = {};
let remote, remoteError, calls, transaction, inventory, movements, paymentUpdates, checkoutOrder;
mock.module("../../lib/database/prisma.js", { namedExports: { prisma } });
mock.module("../../lib/payments/midtrans.js", {
  namedExports: {
    getMidtransConfig: () => ({ clientKey: "SB-Mid-client-test", serverKey: "never-public" }),
    midtransRequest: async (path, options) => {
      calls.push({ path, options });
      if (remoteError) throw remoteError;
      return remote;
    },
  },
});
mock.module("../../services/pos-service.js", {
  namedExports: { checkoutPos: async (order) => {
    checkoutOrder = order;
    transaction.gatewayOrderId = order.gatewayOrderId;
    return { id: transaction.id, idempotent: false };
  } },
});
const { createQrisPayment, syncQrisPayment, handleMidtransNotification } = await import("../../services/midtrans-service.js");

beforeEach(() => {
  transaction = {
    id: "transaction", cashierId: "cashier", transactionNumber: "PTW001",
    status: "PENDING", totalAmount: 50000, changeAmount: 0,
    gatewayOrderId: "order-1", gatewayStatus: "pending", snapToken: "snap-test",
    idempotencyKey: "key-1", expiresAt: new Date(Date.now() + 900000),
    tableId: null, customerName: "Pelanggan",
    items: [{ productId: "coffee", quantity: 2, stockReserved: true }],
  };
  inventory = { id: "stock", quantity: 10, reservedQuantity: 2 };
  movements = []; paymentUpdates = []; calls = []; remoteError = null;
  remote = { order_id: "order-1", gross_amount: "50000.00", currency: "IDR", payment_type: "qris", transaction_status: "settlement" };
  Object.assign(prisma, {
    $transaction: async (callback) => callback(prisma),
    $queryRaw: async () => [{ id: transaction.id }],
    transaction: {
      findFirst: async ({ where }) => !where.cashierId || where.cashierId === transaction.cashierId ? structuredClone(transaction) : null,
      findUnique: async () => structuredClone(transaction),
      update: async ({ data }) => { Object.assign(transaction, data); return structuredClone(transaction); },
      updateMany: async ({ data }) => { Object.assign(transaction, data); return { count: 1 }; },
    },
    inventory: {
      findUnique: async () => ({ ...inventory }),
      updateMany: async ({ data }) => {
        inventory.reservedQuantity -= data.reservedQuantity.decrement;
        if (data.quantity) inventory.quantity -= data.quantity.decrement;
        return { count: 1 };
      },
    },
    inventoryMovement: { create: async ({ data }) => movements.push(data) },
    payment: { updateMany: async ({ data }) => paymentUpdates.push(data) },
    tableClaim: { deleteMany: async () => ({ count: 1 }) },
    savedBill: { findFirst: async () => null },
    diningTable: { update: async () => ({}) },
  });
});

test("verified QRIS settlement reduces stock and confirms payment exactly once", async () => {
  const first = await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
  const replay = await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
  assert.equal(first.status, "PAID");
  assert.equal(replay.status, "PAID");
  assert.equal(inventory.quantity, 8);
  assert.equal(inventory.reservedQuantity, 0);
  assert.equal(movements.length, 1);
  assert.equal(movements[0].quantityDelta, -2);
  assert.equal(paymentUpdates[0].status, "CONFIRMED");
  assert.equal(calls.length, 1);
});

for (const status of ["pending", "cancel", "deny", "expire"]) {
  test(status + " does not record a sale or reduce physical stock", async () => {
    remote.transaction_status = status;
    const result = await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
    assert.equal(inventory.quantity, 10);
    assert.equal(movements.length, 0);
    assert.equal(result.status, status === "pending" ? "PENDING" : "VOIDED");
    assert.equal(inventory.reservedQuantity, status === "pending" ? 2 : 0);
    if (status !== "pending") assert.equal(paymentUpdates[0].status, "FAILED");
  });
}

test("a pending status arriving after settlement cannot undo a paid sale", async () => {
  await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
  remote.transaction_status = "pending";
  await handleMidtransNotification("order-1");
  assert.equal(transaction.status, "PAID");
  assert.equal(movements.length, 1);
});

test("a cashier cannot read or finalize another cashier's payment", async () => {
  await assert.rejects(syncQrisPayment({ transactionId: "transaction", cashierId: "other" }), /tidak ditemukan/);
  assert.equal(calls.length, 0);
});

for (const override of [
  { gross_amount: "1.00" }, { order_id: "wrong" }, { payment_type: "credit_card" },
  { currency: "USD" }, { fraud_status: "challenge" },
]) {
  test("rejects inconsistent provider confirmation " + JSON.stringify(override), async () => {
    Object.assign(remote, override);
    await assert.rejects(syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" }));
    assert.equal(transaction.status, "PENDING");
    assert.equal(movements.length, 0);
  });
}

test("Snap 404 is pending until the explicit blanket expiry plus grace period", async () => {
  remote = null;
  let result = await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
  assert.equal(result.status, "PENDING");
  assert.equal(inventory.reservedQuantity, 2);
  transaction.expiresAt = new Date(Date.now() - 180000);
  result = await syncQrisPayment({ transactionId: "transaction", cashierId: "cashier" });
  assert.equal(result.status, "VOIDED");
  assert.equal(inventory.reservedQuantity, 0);
  assert.equal(inventory.quantity, 10);
});

test("token creation uses server-priced amount and allows only QRIS", async () => {
  remote = { token: "new-snap-token" };
  const result = await createQrisPayment({ cashierId: "cashier", customerName: "Test" });
  assert.equal(checkoutOrder.paymentPending, true);
  assert.equal(checkoutOrder.paymentMethod, "QRIS");
  assert.equal(checkoutOrder.paymentConfirmed, false);
  assert.equal(calls[0].options.body.transaction_details.gross_amount, 50000);
  assert.deepEqual(calls[0].options.body.enabled_payments, ["other_qris"]);
  assert.equal(result.clientKey, "SB-Mid-client-test");
  assert.equal(result.serverKey, undefined);
  assert.equal(result.token, "new-snap-token");
});

test("network ambiguity preserves the reservation and recoverable transaction", async () => {
  remoteError = new Error("Timeout");
  const result = await createQrisPayment({ cashierId: "cashier" });
  assert.equal(result.status, "PENDING");
  assert.equal(result.gatewayStatus, "UNKNOWN");
  assert.equal(inventory.reservedQuantity, 2);
});

test("a definite token rejection releases stock without recording a sale", async () => {
  remoteError = Object.assign(new Error("Rejected"), { status: 401 });
  const result = await createQrisPayment({ cashierId: "cashier" });
  assert.equal(result.status, "VOIDED");
  assert.equal(inventory.reservedQuantity, 0);
  assert.equal(inventory.quantity, 10);
});
