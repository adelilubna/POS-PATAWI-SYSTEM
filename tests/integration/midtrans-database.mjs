import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";

const database = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(database.hostname) || !/^\/patawi_feature_test_\d{13}$/.test(database.pathname)) {
  throw new Error("Integration test must use its uniquely named temporary database.");
}
const gateway = new Map();
let failCreation = false;
let tokenRequests = 0;
mock.module("../../lib/payments/midtrans.js", {
  namedExports: {
    getMidtransConfig: () => ({ clientKey: "SB-Mid-client-test" }),
    midtransRequest: async (path, options) => {
      if (options?.snap) {
        tokenRequests++;
        assert.deepEqual(options.body.enabled_payments, ["other_qris"]);
        if (failCreation) throw new Error("Simulated network timeout");
        const details = options.body.transaction_details;
        gateway.set(details.order_id, { order_id: details.order_id, gross_amount: String(details.gross_amount), payment_type: "qris", transaction_status: "pending", currency: "IDR" });
        return { token: "snap-" + randomUUID() };
      }
      return gateway.get(decodeURIComponent(path.split("/")[1])) || null;
    },
  },
});
const { prisma } = await import("../../lib/database/prisma.js");
const { checkoutPos, getPosCatalog } = await import("../../services/pos-service.js");
const { createQrisPayment, syncQrisPayment } = await import("../../services/midtrans-service.js");
const { getOwnerDashboard } = await import("../../services/dashboard-service.js");
const { parseDashboardDateRange } = await import("../../lib/validations/dashboard.js");

try {
  const cashier = await prisma.user.findUnique({ where: { email: "demo-kasir@patawi.local" } });
  const product = await prisma.product.findUnique({ where: { sku: "PTW-03-01" }, include: { inventory: true } });
  const table = await prisma.diningTable.findUnique({ where: { number: "2" } });
  const before = await getOwnerDashboard(parseDashboardDateRange());
  const order = {
    idempotencyKey: randomUUID(), cashierId: cashier.id, cashierName: cashier.name,
    customerName: "QRIS database test", customerId: "walk-in", orderType: "DINE_IN", tableId: table.id,
    items: [{ productId: product.id, quantity: 2 }], discount: null,
  };
  const pending = await createQrisPayment(order);
  assert.equal(pending.status, "PENDING");
  const replay = await createQrisPayment(order);
  assert.equal(replay.id, pending.id);
  assert.equal(tokenRequests, 1);
  let stock = await prisma.inventory.findUnique({ where: { productId: product.id } });
  assert.equal(stock.quantity, product.inventory.quantity);
  assert.equal(stock.reservedQuantity, 2);
  assert.equal((await prisma.diningTable.findUnique({ where: { id: table.id } })).status, "OCCUPIED");
  const catalog = await getPosCatalog();
  assert.equal(catalog.products.find((item) => item.id === product.id).stockQuantity, product.inventory.quantity - 2);
  await assert.rejects(checkoutPos({
    ...order, idempotencyKey: randomUUID(), tableId: null, orderType: "TAKE_AWAY",
    items: [{ productId: product.id, quantity: product.inventory.quantity }],
    paymentMethod: "CASH", paymentConfirmed: true, paidAmount: 1000000,
  }), /Stok/);
  gateway.get(pending.orderId).transaction_status = "settlement";
  const paid = await Promise.all([
    syncQrisPayment({ transactionId: pending.id, cashierId: cashier.id }),
    syncQrisPayment({ transactionId: pending.id, cashierId: cashier.id }),
  ]);
  assert.ok(paid.every((item) => item.status === "PAID"));
  stock = await prisma.inventory.findUnique({ where: { productId: product.id } });
  assert.equal(stock.quantity, product.inventory.quantity - 2);
  assert.equal(stock.reservedQuantity, 0);
  assert.equal(await prisma.inventoryMovement.count({ where: { transactionId: pending.id, type: "SALE" } }), 1);
  assert.equal((await prisma.payment.findFirst({ where: { transactionId: pending.id } })).status, "CONFIRMED");
  assert.equal((await prisma.diningTable.findUnique({ where: { id: table.id } })).status, "AVAILABLE");
  const dashboard = await getOwnerDashboard(parseDashboardDateRange());
  assert.equal(dashboard.transactionCount, before.transactionCount + 1);
  assert.equal(dashboard.revenue, before.revenue + Number(product.price) * 2);
  console.log("PASS MySQL: pending reservation, idempotent creation, concurrent settlement, one stock movement, paid dashboard and table release.");

  const cancelled = await createQrisPayment({ ...order, idempotencyKey: randomUUID(), orderType: "TAKE_AWAY", tableId: null });
  gateway.get(cancelled.orderId).gross_amount = "1";
  await assert.rejects(syncQrisPayment({ transactionId: cancelled.id, cashierId: cashier.id }), /nominal/);
  gateway.get(cancelled.orderId).gross_amount = String(cancelled.totalAmount);
  gateway.get(cancelled.orderId).transaction_status = "cancel";
  assert.equal((await syncQrisPayment({ transactionId: cancelled.id, cashierId: cashier.id })).status, "VOIDED");
  stock = await prisma.inventory.findUnique({ where: { productId: product.id } });
  assert.equal(stock.reservedQuantity, 0);
  assert.equal(stock.quantity, product.inventory.quantity - 2);
  assert.equal((await prisma.payment.findFirst({ where: { transactionId: cancelled.id } })).status, "FAILED");
  console.log("PASS MySQL: provider amount mismatch is rejected; cancellation releases reservation without reducing stock.");

  failCreation = true;
  const unknown = await createQrisPayment({ ...order, idempotencyKey: randomUUID(), orderType: "TAKE_AWAY", tableId: null });
  assert.equal(unknown.status, "PENDING");
  assert.equal(unknown.gatewayStatus, "UNKNOWN");
  assert.equal((await prisma.inventory.findUnique({ where: { productId: product.id } })).reservedQuantity, 2);
  await prisma.transaction.update({ where: { id: unknown.id }, data: { expiresAt: new Date(Date.now() - 180000) } });
  assert.equal((await syncQrisPayment({ transactionId: unknown.id, cashierId: cashier.id })).status, "VOIDED");
  assert.equal((await prisma.inventory.findUnique({ where: { productId: product.id } })).reservedQuantity, 0);
  console.log("PASS MySQL: ambiguous timeout retains reservations; an expired unstarted session releases them.");

  const contested = await prisma.product.findUnique({ where: { sku: "PTW-03-02" }, include: { inventory: true } });
  const cashOrder = {
    ...order, orderType: "TAKE_AWAY", tableId: null, paymentMethod: "CASH", paymentConfirmed: true,
    items: [{ productId: contested.id, quantity: contested.inventory.quantity }], paidAmount: 1000000,
  };
  const races = await Promise.allSettled([
    checkoutPos({ ...cashOrder, idempotencyKey: randomUUID() }),
    checkoutPos({ ...cashOrder, idempotencyKey: randomUUID() }),
  ]);
  assert.equal(races.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal((await prisma.inventory.findUnique({ where: { productId: contested.id } })).quantity, 0);
  console.log("PASS MySQL: concurrent Cash checkouts cannot sell the same final stock twice.");
} finally {
  await prisma.$disconnect();
}
