import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

export async function getSalesReport(range, groupBy = "day") {
  const transactions = await prisma.transaction.findMany({
    where: {
      status: "PAID",
      paidAt: {
        gte: range.start,
        lt: range.endExclusive,
      },
    },
    select: {
      id: true,
      transactionNumber: true,
      paidAt: true,
      subtotal: true,
      discountAmount: true,
      taxAmount: true,
      serviceChargeAmount: true,
      totalAmount: true,
      cashierName: true,
      orderType: true,
      items: {
        select: {
          productId: true,
          productName: true,
          quantity: true,
          unitPrice: true,
          costPrice: true,
          totalPrice: true,
          product: {
            select: {
              category: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
      payments: {
        where: {
          status: "CONFIRMED",
        },
        select: {
          method: true,
          amount: true,
        },
      },
    },
    orderBy: {
      paidAt: "asc",
    },
  });

  let grossSales = 0;
  let discounts = 0;
  let tax = 0;
  let serviceCharge = 0;
  let totalRevenue = 0;
  let costOfGoods = 0;
  const salesTrendMap = new Map();
  const productMap = new Map();
  const categoryMap = new Map();
  const paymentMap = new Map();
  const sourceTransactions = [];

  for (const transaction of transactions) {
    const subtotal = decimalToNumber(transaction.subtotal);
    const discountAmount = decimalToNumber(
      transaction.discountAmount,
    );
    const taxAmount = decimalToNumber(transaction.taxAmount);
    const serviceChargeAmount = decimalToNumber(
      transaction.serviceChargeAmount,
    );
    const totalAmount = decimalToNumber(transaction.totalAmount);

    grossSales += subtotal;
    discounts += discountAmount;
    tax += taxAmount;
    serviceCharge += serviceChargeAmount;
    totalRevenue += totalAmount;

    const trendKey = getTrendKey(transaction.paidAt, groupBy);
    const trend = salesTrendMap.get(trendKey) ?? {
      period: trendKey,
      revenue: 0,
      transactionCount: 0,
    };
    trend.revenue += totalAmount;
    trend.transactionCount += 1;
    salesTrendMap.set(trendKey, trend);

    for (const payment of transaction.payments) {
      const method = payment.method;
      paymentMap.set(
        method,
        (paymentMap.get(method) ?? 0) +
          decimalToNumber(payment.amount),
      );
    }

    for (const item of transaction.items) {
      const quantity = item.quantity;
      const itemRevenue = decimalToNumber(item.totalPrice);
      const itemCost =
        decimalToNumber(item.costPrice) * quantity;
      const categoryId =
        item.product?.category?.id ?? "uncategorized";
      const categoryName =
        item.product?.category?.name ?? "Tanpa kategori";

      costOfGoods += itemCost;

      const product = productMap.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        quantity: 0,
        revenue: 0,
      };
      product.quantity += quantity;
      product.revenue += itemRevenue;
      productMap.set(item.productId, product);

      const category = categoryMap.get(categoryId) ?? {
        categoryId,
        categoryName,
        quantity: 0,
        revenue: 0,
      };
      category.quantity += quantity;
      category.revenue += itemRevenue;
      categoryMap.set(categoryId, category);
    }

    sourceTransactions.push({
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      paidAt: transaction.paidAt,
      cashierName: transaction.cashierName,
      orderType: transaction.orderType,
      grossSales: subtotal,
      discountAmount,
      taxAmount,
      serviceChargeAmount,
      totalAmount,
    });
  }

  const transactionCount = transactions.length;
  const netSales = grossSales - discounts;
  const estimatedGrossProfit = netSales - costOfGoods;

  return {
    range: {
      from: range.from,
      to: range.to,
    },
    groupBy,
    summary: {
      grossSales,
      discounts,
      tax,
      serviceCharge,
      netSales,
      totalRevenue,
      transactionCount,
      averageTransactionValue:
        transactionCount > 0
          ? totalRevenue / transactionCount
          : 0,
      costOfGoods,
      estimatedGrossProfit,
    },
    salesTrend: [...salesTrendMap.values()].sort((a, b) =>
      a.period.localeCompare(b.period),
    ),
    bestSellingProducts: [...productMap.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10),
    categoryPerformance: [...categoryMap.values()].sort(
      (a, b) => b.revenue - a.revenue,
    ),
    paymentDistribution: ["CASH", "TRANSFER", "QRIS"].map(
      (method) => ({
        method,
        amount: paymentMap.get(method) ?? 0,
      }),
    ),
    sourceTransactions,
  };
}

function getTrendKey(date, groupBy) {
  const value = new Date(date);

  if (groupBy === "month") {
    return value.toISOString().slice(0, 7);
  }

  if (groupBy === "week") {
    const day = value.getUTCDay() || 7;
    value.setUTCDate(value.getUTCDate() - day + 1);
    return value.toISOString().slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}
