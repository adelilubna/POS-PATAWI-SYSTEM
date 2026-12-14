import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

function mapProduct(product) {
  return {
    ...product,
    price: decimalToNumber(product.price),
    costPrice: decimalToNumber(product.costPrice),
    inventory: product.inventory
      ? {
          ...product.inventory,
          quantity: product.inventory.quantity,
          reservedQuantity: product.inventory.reservedQuantity,
          lowStockThreshold: product.inventory.lowStockThreshold,
        }
      : null,
  };
}

export async function listProducts({
  search,
  active,
  categoryId,
  page,
  pageSize,
  skip,
}) {
  const where = {};

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { sku: { contains: search } },
      { barcode: { contains: search } },
    ];
  }

  if (active !== undefined) {
    where.active = active;
  }

  if (categoryId) {
    where.categoryId = categoryId;
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        sku: true,
        barcode: true,
        price: true,
        costPrice: true,
        trackStock: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        inventory: {
          select: {
            quantity: true,
            reservedQuantity: true,
            lowStockThreshold: true,
          },
        },
        images: {
          where: { isPrimary: true },
          select: {
            id: true,
            url: true,
            altText: true,
          },
          take: 1,
        },
      },
      orderBy: [{ active: "desc" }, { name: "asc" }],
      skip,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products: products.map(mapProduct),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getProduct(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
      sku: true,
      barcode: true,
      price: true,
      costPrice: true,
      trackStock: true,
      active: true,
      categoryId: true,
      category: {
        select: {
          id: true,
          name: true,
        },
      },
      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
        },
      },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          url: true,
          altText: true,
          isPrimary: true,
        },
      },
    },
  });

  return product ? mapProduct(product) : null;
}

export async function createProduct(input) {
  const {
    imageUrl,
    imageAlt,
    quantity,
    lowStockThreshold,
    actorId,
    ...productInput
  } = input;

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        ...productInput,
        inventory: {
          create: {
            quantity,
            lowStockThreshold,
          },
        },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        costPrice: true,
        active: true,
        inventory: {
          select: {
            id: true,
          },
        },
      },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: product.inventory.id,
        productId: product.id,
        actorId,
        type: "ADJUSTMENT",
        quantityBefore: 0,
        quantityDelta: quantity,
        quantityAfter: quantity,
        reason: "Initial stock",
      },
    });

    if (imageUrl) {
      await tx.productImage.create({
        data: {
          productId: product.id,
          url: imageUrl,
          altText: imageAlt ?? product.name,
          isPrimary: true,
        },
      });
    }

    return {
      ...product,
      price: decimalToNumber(product.price),
      costPrice: decimalToNumber(product.costPrice),
    };
  });
}

export async function updateProduct(id, input) {
  const {
    imageUrl,
    imageAlt,
    quantity,
    lowStockThreshold,
    actorId,
    ...productInput
  } = input;

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id },
      data: productInput,
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        costPrice: true,
        active: true,
      },
    });

    if (lowStockThreshold !== undefined) {
      await tx.inventory.update({
        where: { productId: id },
        data: {
          lowStockThreshold,
        },
      });
    }

    if (quantity !== undefined) {
      const inventory = await tx.inventory.findUnique({
        where: { productId: id },
        select: {
          id: true,
          quantity: true,
        },
      });

      if (!inventory) {
        throw new Error("Inventory produk tidak ditemukan.");
      }

      const quantityDelta = quantity - inventory.quantity;

      if (quantityDelta !== 0) {
        await tx.inventory.update({
          where: { id: inventory.id },
          data: { quantity },
        });

        await tx.inventoryMovement.create({
          data: {
            inventoryId: inventory.id,
            productId: id,
            actorId,
            type: "ADJUSTMENT",
            quantityBefore: inventory.quantity,
            quantityDelta,
            quantityAfter: quantity,
            reason: "Product edit stock adjustment",
          },
        });
      }
    }

    if (imageUrl) {
      await tx.productImage.updateMany({
        where: {
          productId: id,
          isPrimary: true,
        },
        data: {
          isPrimary: false,
        },
      });

      await tx.productImage.create({
        data: {
          productId: id,
          url: imageUrl,
          altText: imageAlt ?? product.name,
          isPrimary: true,
        },
      });
    }

    return {
      ...product,
      price: decimalToNumber(product.price),
      costPrice: decimalToNumber(product.costPrice),
    };
  });
}

export async function deleteProduct(id) {
  const [transactionItemCount, savedBillItemCount, movementCount] =
    await Promise.all([
      prisma.transactionItem.count({ where: { productId: id } }),
      prisma.savedBillItem.count({ where: { productId: id } }),
      prisma.inventoryMovement.count({ where: { productId: id } }),
    ]);

  const hasDependencies =
    transactionItemCount > 0 ||
    savedBillItemCount > 0 ||
    movementCount > 0;

  if (hasDependencies) {
    await prisma.product.update({
      where: { id },
      data: { active: false },
    });

    return {
      deleted: false,
      deactivated: true,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.inventory.delete({
      where: { productId: id },
    });
    await tx.product.delete({
      where: { id },
    });
  });

  return {
    deleted: true,
    deactivated: false,
  };
}
