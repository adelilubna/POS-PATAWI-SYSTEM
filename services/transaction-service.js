import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

export async function listTransactions({
  cashierId,
  search,
  from,
  to,
  paymentMethod,
  orderType,
  status,
  page,
  pageSize,
  skip,
}) {
  const where = {
    ...(cashierId ? { cashierId } : {}),
  };

  if (status) {
    where.status = status;
  } else {
    where.status = { in: ["PAID", "VOIDED"] };
  }

  if (from || to) {
    where.paidAt = {};

    if (from) {
      where.paidAt.gte = from;
    }

    if (to) {
      where.paidAt.lt = to;
    }
  }

  if (paymentMethod) {
    where.payments = {
      some: {
        method: paymentMethod,
        status: "CONFIRMED",
      },
    };
  }

  if (orderType) {
    where.orderType = orderType;
  }

  if (search) {
    where.OR = [
      { transactionNumber: { contains: search } },
      { cashierName: { contains: search } },
      { customerName: { contains: search } },
      { customer: { name: { contains: search } } },
    ];
  }

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      select: {
        id: true,
        transactionNumber: true,
        cashierName: true,
      customerName: true,
        orderType: true,
        status: true,
        totalAmount: true,
        paidAt: true,
        table: {
          select: {
            number: true,
          },
        },
        customer: {
          select: {
            name: true,
          },
        },
        payments: {
          select: {
            method: true,
            status: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
      orderBy: {
        paidAt: "desc",
      },
      skip,
      take: pageSize,
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    transactions: transactions.map((transaction) => ({
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      cashierName: transaction.cashierName,
      orderType: transaction.orderType,
      status: transaction.status,
      totalAmount: decimalToNumber(transaction.totalAmount),
      paidAt: transaction.paidAt,
      tableNumber: transaction.table?.number ?? null,
      customerName: transaction.customerName || transaction.customer?.name || null,
      paymentMethods: transaction.payments
        .filter((payment) => payment.status === "CONFIRMED")
        .map((payment) => payment.method),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getTransactionDetail({
  transactionId,
  cashierId,
}) {
  const transaction = await prisma.transaction.findFirst({
    where: {
      id: transactionId,
      ...(cashierId ? { cashierId } : {}),
    },
    select: {
      id: true,
      transactionNumber: true,
      cashierName: true,
      customerName: true,
      orderType: true,
      status: true,
      subtotal: true,
      discountName: true,
      discountAmount: true,
      taxAmount: true,
      serviceChargeAmount: true,
      totalAmount: true,
      paidAmount: true,
      changeAmount: true,
      paidAt: true,
      createdAt: true,
      customer: {
        select: {
          name: true,
          phone: true,
          email: true,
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
          note: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      payments: {
        select: {
          id: true,
          method: true,
          status: true,
          amount: true,
          reference: true,
          createdAt: true,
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

  return {
    id: transaction.id,
    transactionNumber: transaction.transactionNumber,
    cashierName: transaction.cashierName,
    orderType: transaction.orderType,
    status: transaction.status,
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
    paidAt: transaction.paidAt,
    createdAt: transaction.createdAt,
    customer: transaction.customerName ? { ...transaction.customer, name: transaction.customerName } : transaction.customer,
    tableNumber: transaction.table?.number ?? null,
    items: transaction.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: decimalToNumber(item.unitPrice),
      totalPrice: decimalToNumber(item.totalPrice),
      note: item.note,
    })),
    payments: transaction.payments.map((payment) => ({
      id: payment.id,
      method: payment.method,
      status: payment.status,
      amount: decimalToNumber(payment.amount),
      reference: payment.reference,
      createdAt: payment.createdAt,
    })),
  };
}
