import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/database/prisma";
import { withTransactionRetry } from "@/lib/database/transaction";
import { getMidtransConfig, midtransRequest } from "@/lib/payments/midtrans";
import { checkoutPos } from "@/services/pos-service";

function paymentView(transaction) {
  return {
    id: transaction.id, transactionNumber: transaction.transactionNumber,
    status: transaction.status, gatewayStatus: transaction.gatewayStatus,
    totalAmount: Number(transaction.totalAmount), changeAmount: Number(transaction.changeAmount || 0),
    paidAt: transaction.paidAt, expiresAt: transaction.expiresAt,
    token: transaction.snapToken || null, orderId: transaction.gatewayOrderId,
  };
}

export async function listPendingQris(cashierId) {
  const transactions = await prisma.transaction.findMany({
    where: { cashierId, status: "PENDING", gatewayOrderId: { not: null } },
    orderBy: { createdAt: "desc" }, take: 20,
  });
  return {
    transactions: transactions.map(paymentView),
    clientKey: (process.env.MIDTRANS_CLIENT_KEY || "").trim(),
  };
}

export async function createQrisPayment(order) {
  const { clientKey } = getMidtransConfig();
  const start = new Date();
  const result = await checkoutPos({
    ...order, gatewayOrderId: "PTW-" + randomUUID(),
    expiresAt: new Date(start.getTime() + 15 * 60000),
    paymentPending: true, paymentConfirmed: false, paymentMethod: "QRIS", paidAmount: 0,
  });
  let transaction = await prisma.transaction.findUnique({ where: { id: result.id } });
  if (result.idempotent) {
    if (!transaction.gatewayOrderId) throw new Error("Idempotency key sudah digunakan untuk pembayaran Cash.");
    return { ...paymentView(transaction), clientKey };
  }
  try {
    const response = await midtransRequest("/transactions", {
      snap: true,
      body: {
        transaction_details: { order_id: transaction.gatewayOrderId, gross_amount: Number(transaction.totalAmount) },
        customer_details: { first_name: transaction.customerName || "Customer Patawi" },
        enabled_payments: ["other_qris"],
        expiry: { start_time: start.toISOString().slice(0, 19).replace("T", " ") + " +0000", unit: "minutes", duration: 15 },
      },
    });
    if (typeof response.token !== "string" || !response.token) throw new Error("Snap Token belum diterima.");
    transaction = await prisma.transaction.update({
      where: { id: transaction.id }, data: { snapToken: response.token, gatewayStatus: "pending" },
    });
  } catch (error) {
    // Only a definite rejection can release the reservation immediately.
    // A network timeout might still have created a payable remote order.
    if ([400, 401, 403, 422].includes(error.status)) {
      transaction = await finishQrisPayment(transaction.id, "deny");
    } else {
      await prisma.transaction.updateMany({
        where: { id: transaction.id, status: "PENDING" }, data: { gatewayStatus: "UNKNOWN" },
      });
      transaction = await prisma.transaction.findUnique({ where: { id: transaction.id } });
    }
    return { ...paymentView(transaction), clientKey, message: error.message };
  }
  return { ...paymentView(transaction), clientKey };
}

export async function syncQrisPayment({ transactionId, cashierId }) {
  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, gatewayOrderId: { not: null }, ...(cashierId ? { cashierId } : {}) },
  });
  if (!transaction) throw new Error("Pembayaran tidak ditemukan.");
  if (transaction.status !== "PENDING") return paymentView(transaction);
  const remote = await midtransRequest("/" + encodeURIComponent(transaction.gatewayOrderId) + "/status");
  if (!remote) {
    // Snap has no Core status until a channel is selected. Its explicit blanket
    // expiry is based on the same UTC start time; allow notification delay too.
    if (transaction.expiresAt && Date.now() > transaction.expiresAt.getTime() + 120000) {
      return paymentView(await finishQrisPayment(transaction.id, "expire"));
    }
    return { ...paymentView(transaction), gatewayStatus: "pending" };
  }
  if (remote.order_id !== transaction.gatewayOrderId || Number(remote.gross_amount) !== Number(transaction.totalAmount)) {
    throw new Error("Nomor order atau nominal Midtrans tidak sesuai.");
  }
  if (remote.currency && remote.currency !== "IDR") throw new Error("Mata uang pembayaran tidak sesuai.");
  if (remote.transaction_status === "settlement" && (remote.payment_type !== "qris" || (remote.fraud_status && remote.fraud_status !== "accept"))) {
    throw new Error("Pembayaran QRIS belum terverifikasi.");
  }
  return paymentView(await finishQrisPayment(transaction.id, remote.transaction_status));
}

async function finishQrisPayment(transactionId, gatewayStatus) {
  return withTransactionRetry(() => prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Transaction WHERE id = ${transactionId} FOR UPDATE`;
    const transaction = await tx.transaction.findUnique({
      where: { id: transactionId }, include: { items: true },
    });
    // Duplicate / out-of-order callbacks never change a completed transaction.
    if (transaction.status !== "PENDING") return transaction;
    const paid = gatewayStatus === "settlement";
    const closed = ["cancel", "deny", "expire", "failure"].includes(gatewayStatus);
    if (!paid && !closed) {
      return tx.transaction.update({ where: { id: transactionId }, data: { gatewayStatus: String(gatewayStatus || "pending").slice(0, 32) } });
    }
    for (const item of [...transaction.items].sort((a, b) => a.productId.localeCompare(b.productId))) {
      if (!item.stockReserved) continue;
      const inventory = await tx.inventory.findUnique({ where: { productId: item.productId } });
      if (!inventory) throw new Error("Data inventori pembayaran tidak ditemukan.");
      const updated = await tx.inventory.updateMany({
        where: { id: inventory.id, quantity: inventory.quantity, reservedQuantity: { gte: item.quantity }, ...(paid ? { quantity: { gte: item.quantity, equals: inventory.quantity } } : {}) },
        data: { reservedQuantity: { decrement: item.quantity }, ...(paid ? { quantity: { decrement: item.quantity } } : {}) },
      });
      if (updated.count !== 1) throw new Error("Reservasi stok berubah. Cek status kembali.");
      if (paid) {
        await tx.inventoryMovement.create({
          data: {
            inventoryId: inventory.id, productId: item.productId, actorId: transaction.cashierId,
            transactionId, type: "SALE", quantityBefore: inventory.quantity,
            quantityDelta: -item.quantity, quantityAfter: inventory.quantity - item.quantity,
            reason: "QRIS " + transaction.transactionNumber,
          },
        });
      }
    }
    await tx.payment.updateMany({
      where: { transactionId, method: "QRIS", status: "PENDING" },
      data: { status: paid ? "CONFIRMED" : "FAILED", reference: transaction.gatewayOrderId },
    });
    if (transaction.tableId) {
      await tx.tableClaim.deleteMany({ where: { tableId: transaction.tableId, claimKey: transaction.idempotencyKey } });
      const activeBill = await tx.savedBill.findFirst({ where: { tableId: transaction.tableId, status: "SAVED" }, select: { id: true } });
      await tx.diningTable.update({ where: { id: transaction.tableId }, data: { status: activeBill ? "OCCUPIED" : "AVAILABLE" } });
    }
    return tx.transaction.update({
      where: { id: transactionId },
      data: {
        gatewayStatus, status: paid ? "PAID" : "VOIDED", paidAt: paid ? new Date() : null,
        paidAmount: paid ? transaction.totalAmount : 0, changeAmount: 0,
      },
    });
  }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 10000 }));
}

export async function handleMidtransNotification(orderId) {
  const transaction = await prisma.transaction.findUnique({ where: { gatewayOrderId: orderId }, select: { id: true } });
  if (!transaction) throw new Error("Order Midtrans tidak ditemukan.");
  // The notification is only a trigger. Status and amount come from Midtrans GET.
  await syncQrisPayment({ transactionId: transaction.id });
  return { received: true };
}
