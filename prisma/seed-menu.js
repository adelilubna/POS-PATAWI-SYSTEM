import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { menuCategories } from "./menu-data.js";

config({ path: ".env.local", quiet: true });
config({ quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi.");
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL) });
try {
  await prisma.$transaction(async (tx) => {
    for (const group of menuCategories) {
      const category = await tx.category.upsert({
        where: { name: group.name },
        create: { name: group.name, description: group.description, sortOrder: group.sortOrder },
        update: { description: group.description, sortOrder: group.sortOrder },
      });
      for (const menu of group.products) {
        const productData = { categoryId: category.id, name: menu.name, description: menu.description, price: menu.price };
        const product = await tx.product.upsert({
          where: { sku: menu.sku }, create: { ...productData, sku: menu.sku, trackStock: true },
          update: productData,
        });
        await tx.inventory.upsert({
          where: { productId: product.id }, update: {},
          create: { productId: product.id, quantity: menu.stock, lowStockThreshold: 5 },
        });
        const image = await tx.productImage.findFirst({ where: { productId: product.id, isPrimary: true }, select: { id: true } });
        if (!image) await tx.productImage.create({ data: { productId: product.id, url: group.imageUrl, altText: menu.name, isPrimary: true } });
      }
    }
    // Demo records remain in history, but the live menu uses the supplied catalog.
    await tx.product.updateMany({ where: { sku: { startsWith: "DEMO-" }, name: { startsWith: "[DEMO]" } }, data: { active: false } });
    await tx.category.updateMany({ where: { name: { startsWith: "[DEMO]" } }, data: { active: false } });
    for (let number = 1; number <= 10; number++) {
      await tx.diningTable.upsert({
        where: { number: String(number) }, update: {},
        create: { number: String(number), capacity: 4, status: "AVAILABLE" },
      });
    }
    for (const [key, value] of Object.entries({ store_name: "Patawi", tax_enabled: "false", service_charge_enabled: "false" })) {
      await tx.setting.upsert({ where: { key }, update: {}, create: { key, value } });
    }
  }, { timeout: 60000 });
  console.log("Seeder selesai: 33 menu, 6 kategori, meja 1–10. Stok existing dipertahankan.");
} finally { await prisma.$disconnect(); }
