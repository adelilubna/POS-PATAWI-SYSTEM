import "server-only";

import { prisma } from "@/lib/database/prisma";

function decimalToNumber(value) {
  return value ? Number(value.toString()) : 0;
}

export async function getPosCatalog() {
  const [products, categories, tables, settings] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        trackStock: true,
        active: true,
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
          },
        },
        images: {
          where: { isPrimary: true },
          select: {
            url: true,
            altText: true,
          },
          take: 1,
        },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.category.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.diningTable.findMany({
      where: { active: true },
      select: {
        id: true,
        number: true,
        capacity: true,
        status: true,
      },
      orderBy: { number: "asc" },
    }),
    prisma.setting.findMany({
      where: {
        key: {
          in: [
            "tax_percentage",
            "service_charge_percentage",
            "tax_enabled",
            "service_charge_enabled",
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
    }),
  ]);

  const settingMap = Object.fromEntries(
    settings.map((setting) => [setting.key, setting.value]),
  );

  return {
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      price: decimalToNumber(product.price),
      trackStock: product.trackStock,
      active: product.active,
      category: product.category,
      stockQuantity:
        product.inventory?.quantity -
        (product.inventory?.reservedQuantity ?? 0),
      imageUrl: product.images[0]?.url ?? null,
      imageAlt: product.images[0]?.altText ?? product.name,
    })),
    categories,
    tables,
    settings: {
      taxEnabled: settingMap.tax_enabled === "true",
      taxPercentage: Number(settingMap.tax_percentage ?? 0),
      serviceChargeEnabled:
        settingMap.service_charge_enabled === "true",
      serviceChargePercentage: Number(
        settingMap.service_charge_percentage ?? 0,
      ),
      businessName: settingMap.store_name || "PATAWI POS",
      businessAddress: settingMap.store_address || "",
      receiptFooter:
        settingMap.receipt_footer ||
        "Terima kasih telah berbelanja.",
      paperWidth: ["58", "80"].includes(
        settingMap.receipt_paper_width,
      )
        ? settingMap.receipt_paper_width
        : "80",
    },
  };
}

export async function savePosBill({
  billId,
  cashierId,
  customerId,
  tableId,
  orderType,
  items,
  discount,
  note,
  allowAnyCashier,
}) {
  const billNumber = billId ? null : await createBillNumber();

  return prisma.$transaction(async (tx) => {
    const existingBill = billId
      ? await tx.savedBill.findFirst({
          where: {
            id: billId,
            ...(allowAnyCashier ? {} : { cashierId }),
            status: "SAVED",
          },
          select: {
            id: true,
            tableId: true,
            cashierId: true,
          },
        })
      : null;

    if (billId && !existingBill) {
      throw new Error("Saved Bill tidak ditemukan atau sudah selesai.");
    }

    if (orderType === "DINE_IN") {
      const table = await lockTableForOrder(tx, tableId);

      if (
        !table ||
        !table.active ||
        (table.status !== "AVAILABLE" &&
          !(
            existingBill?.tableId === tableId &&
            table.status === "OCCUPIED"
          ))
      ) {
        throw new Error("Meja tidak tersedia.");
      }

      if (
        existingBill?.tableId &&
        existingBill.tableId !== tableId
      ) {
        await releaseTableIfUnused(
          tx,
          existingBill.tableId,
          existingBill.id,
        );
      }

      await tx.diningTable.update({
        where: { id: tableId },
        data: { status: "OCCUPIED" },
      });
    } else if (existingBill?.tableId) {
      await releaseTableIfUnused(
        tx,
        existingBill.tableId,
        existingBill.id,
      );
    }

    const productIds = items.map((item) => item.productId);
    const products = await tx.product.findMany({
      where: {
        id: { in: productIds },
        active: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new Error("Satu atau lebih produk tidak tersedia.");
    }

    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );
    let subtotal = 0;

    for (const item of items) {
      const product = productMap.get(item.productId);
      subtotal += decimalToNumber(product.price) * item.quantity;
    }

    const discountAmount =
      discount?.type === "PERCENTAGE"
        ? Math.min(
            subtotal * (discount.value / 100),
            subtotal,
          )
        : discount?.type === "FIXED"
          ? Math.min(discount.value, subtotal)
          : 0;

    const billData = {
        cashierId:
          allowAnyCashier && existingBill
            ? existingBill.cashierId
            : cashierId,
        customerId:
          customerId === "walk-in" ? null : customerId,
        tableId: orderType === "DINE_IN" ? tableId : null,
        orderType,
        status: "SAVED",
        discountName: discount?.name ?? null,
        discountType: discount?.type ?? null,
        discountValue: discount?.value ?? 0,
        discountAmount,
        note,
    };

    if (billId) {
      await tx.savedBillItem.deleteMany({
        where: { savedBillId: billId },
      });

      const bill = await tx.savedBill.update({
        where: { id: billId },
        data: {
          ...billData,
          items: {
            create: items.map((item) => {
              const product = productMap.get(item.productId);
              const unitPrice = decimalToNumber(product.price);

              return {
                productId: item.productId,
                productName: product.name,
                quantity: item.quantity,
                unitPrice,
                totalPrice: unitPrice * item.quantity,
                note: item.note ?? null,
              };
            }),
          },
        },
        select: {
          id: true,
          billNumber: true,
          updatedAt: true,
        },
      });

      return bill;
    }

    const bill = await tx.savedBill.create({
      data: {
        ...billData,
        billNumber,
        items: {
          create: items.map((item) => {
            const product = productMap.get(item.productId);
            const unitPrice = decimalToNumber(product.price);

            return {
              productId: item.productId,
              productName: product.name,
              quantity: item.quantity,
              unitPrice,
              totalPrice: unitPrice * item.quantity,
              note: item.note ?? null,
            };
          }),
        },
      },
      select: {
        id: true,
        billNumber: true,
        createdAt: true,
      },
    });

    return bill;
  }, {
    isolationLevel: "Serializable",
  });
}

export async function listSavedBills({ cashierId, page, pageSize, skip }) {
  const where = {
    status: "SAVED",
    ...(cashierId ? { cashierId } : {}),
  };

  const [bills, total] = await Promise.all([
    prisma.savedBill.findMany({
      where,
      select: {
        id: true,
        billNumber: true,
        orderType: true,
        customerId: true,
        tableId: true,
        createdAt: true,
        updatedAt: true,
        customer: {
          select: {
            id: true,
            name: true,
          },
        },
        table: {
          select: {
            id: true,
            number: true,
          },
        },
        _count: {
          select: {
            items: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.savedBill.count({ where }),
  ]);

  return {
    bills: bills.map((bill) => ({
      ...bill,
      itemCount: bill._count.items,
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

export async function getSavedBill({ billId, cashierId }) {
  const bill = await prisma.savedBill.findFirst({
    where: {
      id: billId,
      status: "SAVED",
      ...(cashierId ? { cashierId } : {}),
    },
    select: {
      id: true,
      billNumber: true,
      customerId: true,
      tableId: true,
      orderType: true,
      discountName: true,
      discountType: true,
      discountValue: true,
      discountAmount: true,
      note: true,
      items: {
        select: {
          productId: true,
          productName: true,
          quantity: true,
          unitPrice: true,
          note: true,
        },
      },
    },
  });

  if (!bill) {
    return null;
  }

  return {
    ...bill,
    discountValue: decimalToNumber(bill.discountValue),
    discountAmount: decimalToNumber(bill.discountAmount),
    items: bill.items.map((item) => ({
      ...item,
      unitPrice: decimalToNumber(item.unitPrice),
    })),
  };
}

export async function cancelSavedBill({ billId, cashierId }) {
  return prisma.$transaction(async (tx) => {
    const bill = await tx.savedBill.findFirst({
      where: {
        id: billId,
        status: "SAVED",
        ...(cashierId ? { cashierId } : {}),
      },
      select: {
        id: true,
        tableId: true,
      },
    });

    if (!bill) {
      throw new Error("Saved Bill tidak ditemukan atau sudah selesai.");
    }

    await tx.savedBill.update({
      where: { id: bill.id },
      data: { status: "CANCELLED" },
    });

    if (bill.tableId) {
      const otherActiveBill = await tx.savedBill.findFirst({
        where: {
          tableId: bill.tableId,
          status: "SAVED",
          id: { not: bill.id },
        },
        select: { id: true },
      });

      if (!otherActiveBill) {
        await tx.diningTable.update({
          where: { id: bill.tableId },
          data: { status: "AVAILABLE" },
        });
      }
    }

    return { success: true };
  });
}

export async function checkoutPos({
  idempotencyKey,
  cashierId,
  cashierName,
  customerId,
  tableId,
  orderType,
  items,
  discount,
  paymentMethod,
  paidAmount,
  note,
  paymentConfirmed,
  paymentReference,
  savedBillId,
  allowAnyCashier,
}) {
  return prisma.$transaction(async (tx) => {
    if (!paymentConfirmed) {
      throw new Error("Pembayaran belum dikonfirmasi.");
    }

    const existingTransaction = await tx.transaction.findUnique({
      where: { idempotencyKey },
      select: {
        id: true,
        transactionNumber: true,
        paidAt: true,
        totalAmount: true,
        changeAmount: true,
      },
    });

    if (existingTransaction) {
      return {
        id: existingTransaction.id,
        transactionNumber: existingTransaction.transactionNumber,
        paidAt: existingTransaction.paidAt,
        totalAmount: decimalToNumber(existingTransaction.totalAmount),
        changeAmount: decimalToNumber(existingTransaction.changeAmount),
        idempotent: true,
      };
    }

    let sourceBill = null;
    let checkoutItems = items;
    let checkoutCustomerId = customerId;
    let checkoutTableId = tableId;
    let checkoutOrderType = orderType;
    let checkoutDiscount = discount;

    if (savedBillId) {
      sourceBill = await tx.savedBill.findFirst({
        where: {
          id: savedBillId,
          ...(allowAnyCashier ? {} : { cashierId }),
          status: "SAVED",
        },
        select: {
          id: true,
          customerId: true,
          tableId: true,
          orderType: true,
          discountName: true,
          discountType: true,
          discountValue: true,
          discountAmount: true,
          items: {
            select: {
              productId: true,
              quantity: true,
              note: true,
            },
          },
        },
      });

      if (!sourceBill) {
        throw new Error("Saved Bill tidak ditemukan atau sudah selesai.");
      }

      checkoutItems = sourceBill.items;
      checkoutCustomerId = sourceBill.customerId ?? "walk-in";
      checkoutTableId = sourceBill.tableId;
      checkoutOrderType = sourceBill.orderType;
      checkoutDiscount = sourceBill.discountType
        ? {
            name: sourceBill.discountName ?? "Diskon",
            type: sourceBill.discountType,
            value: decimalToNumber(sourceBill.discountValue),
          }
        : null;
    }

    const settings = await tx.setting.findMany({
      where: {
        key: {
          in: [
            "tax_enabled",
            "tax_percentage",
            "service_charge_enabled",
            "service_charge_percentage",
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
    const taxEnabled = settingMap.tax_enabled === "true";
    const serviceChargeEnabled =
      settingMap.service_charge_enabled === "true";
    const taxPercentage = Number(settingMap.tax_percentage ?? 0);
    const serviceChargePercentage = Number(
      settingMap.service_charge_percentage ?? 0,
    );

    if (checkoutOrderType === "DINE_IN") {
      if (sourceBill) {
        const table = await lockTableForOrder(
          tx,
          checkoutTableId,
        );

        if (
          !table ||
          !table.active ||
          table.status !== "OCCUPIED"
        ) {
          throw new Error("Meja tidak tersedia.");
        }
      } else {
        await claimTableForCheckout(
          tx,
          checkoutTableId,
          idempotencyKey,
        );
      }
    }

    const productIds = checkoutItems.map((item) => item.productId);
    const products = await tx.product.findMany({
      where: {
        id: { in: productIds },
        active: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        costPrice: true,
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

    if (products.length !== productIds.length) {
      throw new Error("Satu atau lebih produk tidak tersedia.");
    }

    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );
    let subtotal = 0;

    for (const item of checkoutItems) {
      const product = productMap.get(item.productId);
      const availableStock =
        product.inventory?.quantity -
        (product.inventory?.reservedQuantity ?? 0);

      if (
        product.trackStock &&
        (!product.inventory || availableStock < item.quantity)
      ) {
        throw new Error(`Stok ${product.name} tidak mencukupi.`);
      }

      subtotal += decimalToNumber(product.price) * item.quantity;
    }

    const discountAmount =
      checkoutDiscount?.type === "PERCENTAGE"
        ? Math.min(
            subtotal * (checkoutDiscount.value / 100),
            subtotal,
          )
        : checkoutDiscount?.type === "FIXED"
          ? Math.min(checkoutDiscount.value, subtotal)
          : 0;
    const taxAmountFromServer = taxEnabled
      ? (subtotal - discountAmount) * (taxPercentage / 100)
      : 0;
    const serviceChargeAmountFromServer = serviceChargeEnabled
      ? (subtotal - discountAmount) *
        (serviceChargePercentage / 100)
      : 0;
    const totalAmount =
      subtotal -
      discountAmount +
      taxAmountFromServer +
      serviceChargeAmountFromServer;

    if (paidAmount < totalAmount) {
      throw new Error("Jumlah pembayaran kurang dari total.");
    }

    const transactionNumber = await createTransactionNumber(tx);
    const transaction = await tx.transaction.create({
      data: {
        transactionNumber,
        idempotencyKey,
        cashierId,
        cashierName,
        customerId:
          checkoutCustomerId === "walk-in"
            ? null
            : checkoutCustomerId,
        tableId:
          checkoutOrderType === "DINE_IN"
            ? checkoutTableId
            : null,
        orderType: checkoutOrderType,
        status: "PAID",
        subtotal,
        discountName: checkoutDiscount?.name ?? null,
        discountType: checkoutDiscount?.type ?? null,
        discountValue: checkoutDiscount?.value ?? 0,
        discountAmount,
        taxAmount: taxAmountFromServer,
        serviceChargeAmount: serviceChargeAmountFromServer,
        totalAmount,
        paidAmount,
        changeAmount: paidAmount - totalAmount,
        paidAt: new Date(),
        note,
        items: {
          create: checkoutItems.map((item) => {
            const product = productMap.get(item.productId);
            const unitPrice = decimalToNumber(product.price);

            return {
              productId: item.productId,
              productName: product.name,
              quantity: item.quantity,
              unitPrice,
              costPrice: decimalToNumber(product.costPrice),
              totalPrice: unitPrice * item.quantity,
              note: item.note ?? null,
            };
          }),
        },
        payments: {
          create: {
            method: paymentMethod,
            status: "CONFIRMED",
            amount: paidAmount,
            reference: paymentReference ?? null,
          },
        },
      },
      select: {
        id: true,
        transactionNumber: true,
        paidAt: true,
        totalAmount: true,
        changeAmount: true,
      },
    });

    for (const item of checkoutItems) {
      const product = productMap.get(item.productId);

      if (!product.trackStock || !product.inventory) {
        continue;
      }

      const quantityBefore = product.inventory.quantity;
      const quantityAfter = quantityBefore - item.quantity;

      await tx.inventory.update({
        where: { id: product.inventory.id },
        data: { quantity: quantityAfter },
      });

      await tx.inventoryMovement.create({
        data: {
          inventoryId: product.inventory.id,
          productId: item.productId,
          actorId: cashierId,
          transactionId: transaction.id,
          type: "SALE",
          quantityBefore,
          quantityDelta: -item.quantity,
          quantityAfter,
          reason: `Sale ${transaction.transactionNumber}`,
        },
      });
    }

    if (sourceBill) {
      await tx.savedBill.update({
        where: { id: sourceBill.id },
        data: { status: "CHECKED_OUT" },
      });
    }

    if (checkoutOrderType === "DINE_IN" && checkoutTableId) {
      if (!sourceBill) {
        await tx.tableClaim.deleteMany({
          where: {
            tableId: checkoutTableId,
            claimKey: idempotencyKey,
          },
        });
      }

      await tx.diningTable.update({
        where: { id: checkoutTableId },
        data: { status: "AVAILABLE" },
      });
    }

    return {
      id: transaction.id,
      transactionNumber: transaction.transactionNumber,
      paidAt: transaction.paidAt,
      totalAmount: decimalToNumber(transaction.totalAmount),
      changeAmount: decimalToNumber(transaction.changeAmount),
      idempotent: false,
    };
  }, {
    isolationLevel: "Serializable",
  });
}

/*
 * Legacy checkout implementation is replaced above. Keep the helper below.
 */

/*
export async function legacyCheckoutPos() {
}
*/

async function lockTableForOrder(tx, tableId) {
  const lockedRows = await tx.$queryRaw`
    SELECT id, active, status
    FROM DiningTable
    WHERE id = ${tableId}
    FOR UPDATE
  `;

  return lockedRows[0] ?? null;
}

async function claimTableForCheckout(tx, tableId, claimKey) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

  await tx.tableClaim.deleteMany({
    where: {
      tableId,
      expiresAt: { lt: now },
    },
  });

  try {
    await tx.tableClaim.create({
      data: {
        tableId,
        claimKey,
        expiresAt,
      },
    });
  } catch (error) {
    if (error?.code === "P2002") {
      throw new Error("Meja sedang digunakan.");
    }

    throw error;
  }

  const table = await tx.diningTable.findUnique({
    where: { id: tableId },
    select: {
      id: true,
      active: true,
      status: true,
    },
  });

  if (!table || !table.active) {
    throw new Error("Meja tidak tersedia.");
  }

  if (table.status !== "AVAILABLE") {
    throw new Error("Meja sedang digunakan.");
  }

  await tx.diningTable.update({
    where: { id: tableId },
    data: { status: "OCCUPIED" },
  });
}

async function releaseTableIfUnused(tx, tableId, excludeBillId) {
  const activeBill = await tx.savedBill.findFirst({
    where: {
      tableId,
      status: "SAVED",
      ...(excludeBillId ? { id: { not: excludeBillId } } : {}),
    },
    select: { id: true },
  });

  if (!activeBill) {
    await tx.diningTable.update({
      where: { id: tableId },
      data: { status: "AVAILABLE" },
    });
  }
}

async function createTransactionNumber(tx = prisma) {
  const date = new Date();
  const prefix = `P${date.toISOString().slice(2, 10).replaceAll("-", "")}`;
  const latest = await tx.transaction.findFirst({
    where: {
      transactionNumber: { startsWith: prefix },
    },
    orderBy: { transactionNumber: "desc" },
    select: { transactionNumber: true },
  });
  const sequence = latest
    ? Number(latest.transactionNumber.slice(prefix.length)) + 1
    : 1;

  return `${prefix}${String(sequence).padStart(4, "0")}`;
}

async function createBillNumber() {
  const date = new Date();
  const prefix = `B${date.toISOString().slice(2, 10).replaceAll("-", "")}`;
  const latest = await prisma.savedBill.findFirst({
    where: {
      billNumber: { startsWith: prefix },
    },
    orderBy: { billNumber: "desc" },
    select: { billNumber: true },
  });
  const sequence = latest
    ? Number(latest.billNumber.slice(prefix.length)) + 1
    : 1;

  return `${prefix}${String(sequence).padStart(4, "0")}`;
}
