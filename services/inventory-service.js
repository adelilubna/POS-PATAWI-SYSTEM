import "server-only";

import { prisma } from "@/lib/database/prisma";
import { withTransactionRetry } from "@/lib/database/transaction";
import { parseInteger } from "@/lib/validations/master-data";

export async function listInventory({
  search,
  lowStockOnly,
  page,
  pageSize,
  skip,
}) {
  const where = {
    product: {
      active: true,
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
              { barcode: { contains: search } },
            ],
          }
        : {}),
    },
  };

  if (lowStockOnly) {
    const allRows = await prisma.inventory.findMany({
      where,
      select: {
        id: true,
        quantity: true,
        reservedQuantity: true,
        lowStockThreshold: true,
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            trackStock: true,
          },
        },
      },
      orderBy: { quantity: "asc" },
    });

    const filtered = allRows.filter(
      (item) =>
        item.lowStockThreshold > 0 &&
        item.quantity <= item.lowStockThreshold,
    );

    return {
      inventory: filtered.slice(skip, skip + pageSize),
      pagination: {
        page,
        pageSize,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / pageSize),
      },
    };
  }

  const [inventory, total] = await Promise.all([
    prisma.inventory.findMany({
      where,
      select: {
        id: true,
        quantity: true,
        reservedQuantity: true,
        lowStockThreshold: true,
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            trackStock: true,
          },
        },
      },
      orderBy: [
        { quantity: "asc" },
        { product: { name: "asc" } },
      ],
      skip,
      take: pageSize,
    }),
    prisma.inventory.count({ where }),
  ]);

  return {
    inventory,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function recordInventoryMovement({
  productId,
  actorId,
  operation,
  quantity,
  reason,
}) {
  quantity = parseInteger(quantity, "Jumlah stok", { minimum: operation === "ADJUSTMENT" ? 0 : 1 });
  return withTransactionRetry(() => prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        trackStock: true,
        inventory: {
          select: {
            id: true,
            quantity: true,
            reservedQuantity: true,
          },
        },
      },
    });

    if (!product || !product.inventory) {
      throw new Error("Produk atau inventory tidak ditemukan.");
    }

    if (!product.trackStock) {
      throw new Error("Produk ini tidak melacak stok.");
    }

    let quantityDelta;
    let movementType;

    if (operation === "RESTOCK") {
      quantityDelta = quantity;
      movementType = "RESTOCK";
    } else if (operation === "RETURN") {
      quantityDelta = -quantity;
      movementType = "RETURN";
    } else if (operation === "ADJUSTMENT") {
      quantityDelta = quantity - product.inventory.quantity;
      movementType = "ADJUSTMENT";
    } else {
      throw new TypeError("Operasi inventory tidak valid.");
    }

    const quantityAfter = product.inventory.quantity + quantityDelta;

    parseInteger(quantityAfter, "Stok akhir");
    if (quantityAfter < 0) {
      throw new Error("Stok tidak boleh menjadi negatif.");
    }

    if (quantityAfter < product.inventory.reservedQuantity) {
      throw new Error("Stok tidak boleh kurang dari jumlah yang direservasi.");
    }

    await tx.inventory.update({
      where: { id: product.inventory.id },
      data: {
        quantity: quantityAfter,
      },
    });

    await tx.inventoryMovement.create({
      data: {
        inventoryId: product.inventory.id,
        productId,
        actorId,
        type: movementType,
        quantityBefore: product.inventory.quantity,
        quantityDelta,
        quantityAfter,
        reason,
      },
    });

    return {
      productId,
      quantityBefore: product.inventory.quantity,
      quantityDelta,
      quantityAfter,
      operation,
    };
  }, {
    isolationLevel: "Serializable",
  }));
}

export async function listInventoryMovements({
  search,
  type,
  page,
  pageSize,
  skip,
}) {
  const where = {};

  if (search) {
    where.product = {
      OR: [
        { name: { contains: search } },
        { sku: { contains: search } },
      ],
    };
  }

  if (type) {
    where.type = type;
  }

  const [movements, total] = await Promise.all([
    prisma.inventoryMovement.findMany({
      where,
      select: {
        id: true,
        type: true,
        quantityBefore: true,
        quantityDelta: true,
        quantityAfter: true,
        reason: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
        actor: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.inventoryMovement.count({ where }),
  ]);

  return {
    movements,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
