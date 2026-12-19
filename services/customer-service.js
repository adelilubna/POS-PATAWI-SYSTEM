import "server-only";

import { prisma } from "@/lib/database/prisma";

const WALK_IN_CUSTOMER = {
  id: "walk-in",
  name: "Walk-in Customer",
  phone: null,
  email: null,
  address: null,
  active: true,
  isWalkIn: true,
};

export async function listCustomers({ search, active, page, pageSize, skip }) {
  const where = {};

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { email: { contains: search } },
    ];
  }

  if (active !== undefined) {
    where.active = active;
  }

  const matchesWalkIn =
    active !== false &&
    (!search || "walk-in customer".includes(search.toLowerCase()));
  const includeWalkIn = page === 1 && matchesWalkIn;
  const databaseSkip = Math.max(0, skip - (matchesWalkIn ? 1 : 0));
  const databaseTake = includeWalkIn ? pageSize - 1 : pageSize;

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            transactions: true,
            savedBills: true,
          },
        },
      },
      orderBy: [{ name: "asc" }],
      skip: databaseSkip,
      take: databaseTake,
    }),
    prisma.customer.count({ where }),
  ]);

  const mappedCustomers = customers.map((customer) => ({
    ...customer,
    transactionCount: customer._count.transactions,
    savedBillCount: customer._count.savedBills,
    _count: undefined,
  }));

  return {
    customers: includeWalkIn
      ? [WALK_IN_CUSTOMER, ...mappedCustomers]
      : mappedCustomers,
    pagination: {
      page,
      pageSize,
      total: total + (matchesWalkIn ? 1 : 0),
      totalPages: Math.ceil((total + (matchesWalkIn ? 1 : 0)) / pageSize),
    },
  };
}

export async function getCustomer(id) {
  if (id === WALK_IN_CUSTOMER.id) {
    return WALK_IN_CUSTOMER;
  }

  return prisma.customer.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
      active: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function createCustomer(input) {
  return prisma.customer.create({ data: input });
}

export async function updateCustomer(id, input) {
  if (id === WALK_IN_CUSTOMER.id) {
    throw new Error("Walk-in Customer tidak dapat diubah.");
  }

  return prisma.customer.update({
    where: { id },
    data: input,
  });
}

export async function getCustomerTransactions({
  customerId,
  cashierId,
  page,
  pageSize,
  skip,
}) {
  if (customerId === WALK_IN_CUSTOMER.id) {
    return {
      transactions: [],
      pagination: {
        page,
        pageSize,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const where = {
    customerId,
  };

  if (cashierId) {
    where.cashierId = cashierId;
  }

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      select: {
        id: true,
        transactionNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        paidAt: true,
        cashierName: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    transactions: transactions.map((transaction) => ({
      ...transaction,
      totalAmount: Number(transaction.totalAmount.toString()),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
