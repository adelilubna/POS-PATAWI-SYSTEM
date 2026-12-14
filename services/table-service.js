import "server-only";

import { prisma } from "@/lib/database/prisma";

export async function listTables({
  search,
  active,
  status,
  page,
  pageSize,
  skip,
}) {
  const where = {};

  if (search) {
    where.number = { contains: search };
  }

  if (active !== undefined) {
    where.active = active;
  }

  if (status) {
    where.status = status;
  }

  const [tables, total] = await Promise.all([
    prisma.diningTable.findMany({
      where,
      select: {
        id: true,
        number: true,
        capacity: true,
        status: true,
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
      orderBy: [{ number: "asc" }],
      skip,
      take: pageSize,
    }),
    prisma.diningTable.count({ where }),
  ]);

  return {
    tables: tables.map((table) => ({
      ...table,
      transactionCount: table._count.transactions,
      savedBillCount: table._count.savedBills,
      _count: undefined,
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function createTable(input) {
  return prisma.diningTable.create({
    data: {
      ...input,
      status: "AVAILABLE",
    },
  });
}

export async function updateTable(id, input) {
  return prisma.diningTable.update({
    where: { id },
    data: input,
  });
}
