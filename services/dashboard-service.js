import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

function paidDateWhere(range) {
  return {
    status: "PAID",
    paidAt: {
      gte: range.start,
      lt: range.endExclusive,
    },
  };
}

export async function getOwnerDashboard(range) {
  const paidWhere = paidDateWhere(range);

  const [
    revenueAggregate,
    activeProductCount,
    inventoryRows,
    paidTransactions,
    transactionItems,
    payments,
  ] = await Promise.all([
    prisma.transaction.aggregate({
      where: paidWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.product.count({ where: { active: true } }),
    prisma.inventory.findMany({
      where: {
        product: { active: true },
      },
      select: {
        quantity: true,
        lowStockThreshold: true,
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
      },
      orderBy: {
        quantity: "asc",
      },
    }),
    prisma.transaction.findMany({
      where: paidWhere,
      select: {
        id: true,
        transactionNumber: true,
        cashierName: true,
        totalAmount: true,
        paidAt: true,
        orderType: true,
      },
      orderBy: { paidAt: "desc" },
    }),
    prisma.transactionItem.findMany({
      where: {
        transaction: paidWhere,
      },
      select: {
        productId: true,
        productName: true,
        quantity: true,
        totalPrice: true,
      },
    }),
    prisma.payment.findMany({
      where: {
        transaction: paidWhere,
        status: "CONFIRMED",
      },
      select: {
        method: true,
        amount: true,
      },
    }),
  ]);

  const transactionCount = revenueAggregate._count._all;
  const revenue = decimalToNumber(revenueAggregate._sum.totalAmount);
  const averageTransaction =
    transactionCount > 0 ? revenue / transactionCount : 0;

  const lowStockAlerts = inventoryRows
    .filter(
      (inventory) =>
        inventory.lowStockThreshold > 0 &&
        inventory.quantity <= inventory.lowStockThreshold,
    )
    .map((inventory) => ({
      productId: inventory.product.id,
      productName: inventory.product.name,
      sku: inventory.product.sku,
      quantity: inventory.quantity,
      threshold: inventory.lowStockThreshold,
    }));

  const salesTrend = buildSalesTrend(range, paidTransactions);
  const bestSellingProducts = buildBestSellingProducts(transactionItems);
  const paymentSummary = buildPaymentSummary(payments);

  return {
    revenue,
    transactionCount,
    averageTransaction,
    activeProductCount,
    lowStockAlerts,
    salesTrend,
    bestSellingProducts,
    recentTransactions: paidTransactions.slice(0, 8).map((transaction) => ({
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      cashierName: transaction.cashierName,
      totalAmount: decimalToNumber(transaction.totalAmount),
      paidAt: transaction.paidAt,
      orderType: transaction.orderType,
    })),
    paymentSummary,
  };
}

export async function getCashierDashboard(cashierId, range) {
  const paidWhere = {
    ...paidDateWhere(range),
    cashierId,
  };

  const [aggregate, recentTransactions] = await Promise.all([
    prisma.transaction.aggregate({
      where: paidWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.transaction.findMany({
      where: paidWhere,
      select: {
        id: true,
        transactionNumber: true,
        totalAmount: true,
        paidAt: true,
        orderType: true,
      },
      orderBy: { paidAt: "desc" },
      take: 8,
    }),
  ]);

  const transactionCount = aggregate._count._all;
  const sales = decimalToNumber(aggregate._sum.totalAmount);

  return {
    sales,
    transactionCount,
    recentTransactions: recentTransactions.map((transaction) => ({
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      totalAmount: decimalToNumber(transaction.totalAmount),
      paidAt: transaction.paidAt,
      orderType: transaction.orderType,
    })),
  };
}

function buildSalesTrend(range, transactions) {
  const totals = new Map();

  for (const transaction of transactions) {
    const key = transaction.paidAt.toISOString().slice(0, 10);
    totals.set(
      key,
      (totals.get(key) ?? 0) +
        decimalToNumber(transaction.totalAmount),
    );
  }

  const points = [];
  const cursor = new Date(range.start);

  while (cursor < range.endExclusive) {
    const key = cursor.toISOString().slice(0, 10);
    points.push({
      date: key,
      revenue: totals.get(key) ?? 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return points;
}

function buildBestSellingProducts(items) {
  const products = new Map();

  for (const item of items) {
    const current = products.get(item.productId) ?? {
      productId: item.productId,
      productName: item.productName,
      quantity: 0,
      revenue: 0,
    };

    current.quantity += item.quantity;
    current.revenue += decimalToNumber(item.totalPrice);
    products.set(item.productId, current);
  }

  return [...products.values()]
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
}

function buildPaymentSummary(payments) {
  const totals = new Map();

  for (const payment of payments) {
    totals.set(
      payment.method,
      (totals.get(payment.method) ?? 0) +
        decimalToNumber(payment.amount),
    );
  }

  return ["CASH", "TRANSFER", "QRIS"].map((method) => ({
    method,
    amount: totals.get(method) ?? 0,
  }));
}
