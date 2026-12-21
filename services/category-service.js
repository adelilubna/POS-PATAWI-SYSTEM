import "server-only";

import { prisma } from "@/lib/database/prisma";
import { ApiError } from "@/lib/api/errors";

export async function listCategories({ search, active, page, pageSize, skip }) {
  const where = {};

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
    ];
  }

  if (active !== undefined) {
    where.active = active;
  }

  const [categories, total] = await Promise.all([
    prisma.category.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        sortOrder: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { products: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      skip,
      take: pageSize,
    }),
    prisma.category.count({ where }),
  ]);

  return {
    categories: categories.map((category) => ({
      ...category,
      productCount: category._count.products,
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

export async function createCategory(input) {
  return prisma.category.create({
    data: input,
  });
}

export async function updateCategory(id, input) {
  return prisma.category.update({
    where: { id },
    data: input,
  });
}

export async function deleteCategory(id) {
  const category = await prisma.category.findUnique({
    where: { id },
    select: {
      _count: {
        select: { products: true },
      },
    },
  });

  if (!category) {
    throw new ApiError("Kategori tidak ditemukan.", 404);
  }

  if (category._count.products > 0) {
    throw new ApiError(
      "Kategori tidak dapat dihapus karena masih digunakan oleh produk.", 409,
    );
  }

  return prisma.category.delete({ where: { id } });
}
