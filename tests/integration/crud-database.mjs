import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/database/prisma.js";
import { checkoutPos } from "../../services/pos-service.js";
import { updateProduct } from "../../services/product-service.js";
import { recordInventoryMovement } from "../../services/inventory-service.js";

const target = new URL(process.env.DATABASE_URL);
if (!["127.0.0.1", "localhost"].includes(target.hostname) || !/^\/patawi_feature_test_\d{13}$/.test(target.pathname)) {
  throw new Error("CRUD integration requires the disposable feature-test database.");
}
try {
  const cashier = await prisma.user.findUnique({ where: { email: "demo-kasir@patawi.local" } });
  const product = await prisma.product.findUnique({ where: { sku: "PTW-02-01" }, include: { inventory: true } });
  await checkoutPos({
    idempotencyKey: randomUUID(), cashierId: cashier.id, cashierName: cashier.name,
    customerId: "walk-in", orderType: "TAKE_AWAY", items: [{ productId: product.id, quantity: 2 }],
    paymentMethod: "QRIS", paymentPending: true, paymentConfirmed: false, paidAmount: 0,
    gatewayOrderId: "CRUD-" + randomUUID(), expiresAt: new Date(Date.now() + 900000),
  });
  const reserved = await prisma.inventory.findUnique({ where: { productId: product.id } });
  assert.ok(reserved.reservedQuantity >= 2);
  await assert.rejects(updateProduct(product.id, { name: "Must roll back", quantity: reserved.reservedQuantity - 1, actorId: cashier.id }), { status: 409 });
  const after = await prisma.product.findUnique({ where: { id: product.id }, include: { inventory: true } });
  assert.equal(after.name, product.name);
  assert.equal(after.inventory.quantity, reserved.quantity);
  assert.equal(after.inventory.reservedQuantity, reserved.reservedQuantity);
  console.log("PASS MySQL CRUD: rejected product edit rolls back and preserves QRIS stock reservations.");

  const restockProduct = await prisma.product.findUnique({ where: { sku: "PTW-03-04" }, include: { inventory: true } });
  const before = restockProduct.inventory.quantity;
  const movementsBefore = await prisma.inventoryMovement.count({ where: { productId: restockProduct.id } });
  await Promise.all(Array.from({ length: 3 }, () => recordInventoryMovement({ productId: restockProduct.id, actorId: cashier.id, operation: "RESTOCK", quantity: 3, reason: "Concurrent CRUD test" })));
  const final = await prisma.inventory.findUnique({ where: { productId: restockProduct.id } });
  assert.equal(final.quantity, before + 9);
  assert.equal(await prisma.inventoryMovement.count({ where: { productId: restockProduct.id } }), movementsBefore + 3);
  console.log("PASS MySQL CRUD: concurrent restocks preserve every stock increment and movement.");
} finally {
  await prisma.$disconnect();
}
