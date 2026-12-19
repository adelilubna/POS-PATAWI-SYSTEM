import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

export async function getReceiptData({
  transactionId,
  cashierId,
}) {
  const transaction = await prisma.transaction.findFirst({
    where: {
      id: transactionId,
      status: "PAID",
      ...(cashierId ? { cashierId } : {}),
    },
    select: {
      id: true,
      transactionNumber: true,
      cashierName: true,
      customerName: true,
      orderType: true,
      paidAt: true,
      createdAt: true,
      subtotal: true,
      discountName: true,
      discountAmount: true,
      taxAmount: true,
      serviceChargeAmount: true,
      totalAmount: true,
      paidAmount: true,
      changeAmount: true,
      customer: {
        select: {
          name: true,
        },
      },
      table: {
        select: {
          number: true,
        },
      },
      items: {
        select: {
          id: true,
          productName: true,
          quantity: true,
          unitPrice: true,
          totalPrice: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      payments: {
        where: {
          status: "CONFIRMED",
        },
        select: {
          method: true,
          amount: true,
          reference: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  if (!transaction) {
    return null;
  }

  const settings = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          "store_name",
          "store_address",
          "receipt_footer",
          "receipt_paper_width",
        ],
      },
    },
    select: {
      key: true,
      value: true,
    },
  });
  const settingMap = Object.fromEntries(
    settings.map((setting) => [setting.key, setting.value]),
  );
  const paperWidth = ["58", "80"].includes(
    settingMap.receipt_paper_width,
  )
    ? settingMap.receipt_paper_width
    : "80";

  return {
    business: {
      name: settingMap.store_name || "PATAWI POS",
      address: settingMap.store_address || "",
      footer:
        settingMap.receipt_footer ||
        "Terima kasih telah berbelanja.",
    },
    paperWidth,
    transaction: {
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      cashierName: transaction.cashierName,
      orderType: transaction.orderType,
      paidAt: transaction.paidAt ?? transaction.createdAt,
      customerName: transaction.customerName || transaction.customer?.name || null,
      tableNumber: transaction.table?.number ?? null,
      subtotal: decimalToNumber(transaction.subtotal),
      discountName: transaction.discountName,
      discountAmount: decimalToNumber(transaction.discountAmount),
      taxAmount: decimalToNumber(transaction.taxAmount),
      serviceChargeAmount: decimalToNumber(
        transaction.serviceChargeAmount,
      ),
      totalAmount: decimalToNumber(transaction.totalAmount),
      paidAmount: decimalToNumber(transaction.paidAmount),
      changeAmount: decimalToNumber(transaction.changeAmount),
      items: transaction.items.map((item) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: decimalToNumber(item.unitPrice),
        totalPrice: decimalToNumber(item.totalPrice),
      })),
      payments: transaction.payments.map((payment) => ({
        method: payment.method,
        amount: decimalToNumber(payment.amount),
        reference: payment.reference,
      })),
    },
  };
}
