import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
const demoOwnerPassword = process.env.DEMO_OWNER_PASSWORD;
const demoCashierPassword = process.env.DEMO_CASHIER_PASSWORD;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run the DEMO seed.");
}

if (process.env.ALLOW_DEMO_SEED !== "true") {
  throw new Error("Set ALLOW_DEMO_SEED=true to run DEMO seed data.");
}

if (!demoOwnerPassword || !demoCashierPassword) {
  throw new Error(
    "DEMO_OWNER_PASSWORD and DEMO_CASHIER_PASSWORD are required.",
  );
}

const adapter = new PrismaMariaDb(databaseUrl);
const prisma = new PrismaClient({ adapter });

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function seedDemoData() {
  const ownerPasswordHash = await hashPassword(demoOwnerPassword);
  const cashierPasswordHash = await hashPassword(demoCashierPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.upsert({
      where: { username: "demo-owner" },
      update: {
        name: "[DEMO] Owner PATAWI",
        passwordHash: ownerPasswordHash,
        sessionVersion: { increment: 1 },
        role: "OWNER",
        active: true,
      },
      create: {
        name: "[DEMO] Owner PATAWI",
        username: "demo-owner",
        email: "demo-owner@patawi.local",
        passwordHash: ownerPasswordHash,
        role: "OWNER",
      },
    });

    await tx.user.upsert({
      where: { username: "demo-kasir" },
      update: {
        name: "[DEMO] Kasir PATAWI",
        passwordHash: cashierPasswordHash,
        sessionVersion: { increment: 1 },
        role: "KASIR",
        active: true,
      },
      create: {
        name: "[DEMO] Kasir PATAWI",
        username: "demo-kasir",
        email: "demo-kasir@patawi.local",
        passwordHash: cashierPasswordHash,
        role: "KASIR",
      },
    });

    const category = await tx.category.upsert({
      where: { name: "[DEMO] Menu PATAWI" },
      update: {
        description: "Kategori DEMO untuk pengembangan PATAWI POS.",
        active: true,
      },
      create: {
        name: "[DEMO] Menu PATAWI",
        description: "Kategori DEMO untuk pengembangan PATAWI POS.",
      },
    });

    const coffee = await tx.product.upsert({
      where: { sku: "DEMO-COFFEE" },
      update: {
        name: "[DEMO] Kopi PATAWI",
        categoryId: category.id,
        price: "18000",
        costPrice: "8000",
        trackStock: true,
        active: true,
      },
      create: {
        name: "[DEMO] Kopi PATAWI",
        categoryId: category.id,
        sku: "DEMO-COFFEE",
        price: "18000",
        costPrice: "8000",
      },
    });

    const tea = await tx.product.upsert({
      where: { sku: "DEMO-TEA" },
      update: {
        name: "[DEMO] Teh PATAWI",
        categoryId: category.id,
        price: "15000",
        costPrice: "6000",
        trackStock: true,
        active: true,
      },
      create: {
        name: "[DEMO] Teh PATAWI",
        categoryId: category.id,
        sku: "DEMO-TEA",
        price: "15000",
        costPrice: "6000",
      },
    });

    await tx.inventory.upsert({
      where: { productId: coffee.id },
      update: {
        quantity: 25,
        reservedQuantity: 0,
        lowStockThreshold: 5,
      },
      create: {
        productId: coffee.id,
        quantity: 25,
        lowStockThreshold: 5,
      },
    });

    await tx.inventory.upsert({
      where: { productId: tea.id },
      update: {
        quantity: 20,
        reservedQuantity: 0,
        lowStockThreshold: 5,
      },
      create: {
        productId: tea.id,
        quantity: 20,
        lowStockThreshold: 5,
      },
    });

    await tx.productImage.upsert({
      where: { id: "demo-coffee-image" },
      update: {
        productId: coffee.id,
        url: "/images/patawi-mark.svg",
        altText: "[DEMO] Kopi PATAWI",
        isPrimary: true,
      },
      create: {
        id: "demo-coffee-image",
        productId: coffee.id,
        url: "/images/patawi-mark.svg",
        altText: "[DEMO] Kopi PATAWI",
        isPrimary: true,
      },
    });

    await tx.diningTable.upsert({
      where: { number: "DEMO-01" },
      update: {
        capacity: 4,
        status: "AVAILABLE",
        active: true,
      },
      create: {
        number: "DEMO-01",
        capacity: 4,
      },
    });

    await tx.discount.upsert({
      where: { code: "DEMO10" },
      update: {
        name: "[DEMO] Diskon 10%",
        type: "PERCENTAGE",
        value: "10",
        active: true,
      },
      create: {
        name: "[DEMO] Diskon 10%",
        code: "DEMO10",
        type: "PERCENTAGE",
        value: "10",
      },
    });

    const settings = [
      {
        key: "demo_mode",
        value: "true",
        description: "Menandai bahwa database berisi data DEMO.",
      },
      {
        key: "store_name",
        value: "[DEMO] PATAWI POS",
        description: "Nama toko DEMO.",
      },
      {
        key: "store_address",
        value: "[DEMO] Alamat toko PATAWI",
        description: "Alamat toko DEMO.",
      },
      {
        key: "receipt_footer",
        value: "DEMO DATA - NOT FOR PRODUCTION",
        description: "Footer struk DEMO.",
      },
      {
        key: "receipt_paper_width",
        value: "80",
        description: "Ukuran printer thermal DEMO.",
      },
    ];

    for (const setting of settings) {
      await tx.setting.upsert({
        where: { key: setting.key },
        update: {
          value: setting.value,
          description: setting.description,
        },
        create: setting,
      });
    }
  });
}

try {
  await seedDemoData();
  console.log("DEMO PATAWI POS seed completed.");
} catch (error) {
  console.error("DEMO PATAWI POS seed failed.", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
