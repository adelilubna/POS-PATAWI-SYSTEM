const { spawnSync } = require("node:child_process");
const assert = require("node:assert/strict");
const L = require("./local.cjs");
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

// Fixed allowlist in foreign-key order. Neither raw SQL nor a model name comes from the browser.
const cleanupOrder = Object.freeze([
  "inventoryMovement", "payment", "transactionItem", "transaction", "savedBillItem", "savedBill",
  "tableClaim", "productImage", "inventory", "product", "discount", "diningTable", "customer", "category", "user",
]);
const users = Object.freeze([
  { id: "cy-owner", name: "Cypress Owner", username: "cy_owner", role: "OWNER", active: true },
  { id: "cy-cashier-a", name: "Cypress Kasir A", username: "cy_cashier_a", role: "KASIR", active: true },
  { id: "cy-cashier-b", name: "Cypress Kasir B", username: "cy_cashier_b", role: "KASIR", active: true },
  { id: "cy-cashier-inactive", name: "Cypress Kasir Nonaktif", username: "cy_cashier_inactive", role: "KASIR", active: false },
]);
const products = Object.freeze([
  { id: "cy-coffee", name: "Cypress Kopi", sku: "CY-COFFEE", price: "18000", costPrice: "8000", active: true, quantity: 10 },
  { id: "cy-tea", name: "Cypress Teh", sku: "CY-TEA", price: "15000", costPrice: "6000", active: true, quantity: 5 },
  { id: "cy-zero", name: "Cypress Stok Nol", sku: "CY-ZERO", price: "12000", costPrice: "5000", active: true, quantity: 0 },
  { id: "cy-inactive", name: "Cypress Produk Nonaktif", sku: "CY-INACTIVE", price: "10000", costPrice: "4000", active: false, quantity: 3 },
]);
const settings = Object.freeze({ tax_enabled: "false", tax_percentage: "0", service_charge_enabled: "false", service_charge_percentage: "0", store_name: "Cypress PATAWI", receipt_footer: "Cypress testing only", receipt_paper_width: "80" });
function client(lease) {
  return new PrismaClient({ adapter: new PrismaMariaDb({ ...lease.options, connectionLimit: 2 }) });
}
function passwordHashes(env) {
  const result = spawnSync(process.execPath, ["--conditions=react-server", L.path.join(__dirname, "hash-passwords.mjs")], {
    input: JSON.stringify({ owner: env.PATAWI_CYPRESS_OWNER_PASSWORD, cashier: env.PATAWI_CYPRESS_CASHIER_PASSWORD }),
    encoding: "utf8", windowsHide: true,
  });
  if (result.error || result.status !== 0) L.fail("APPLICATION_PASSWORD_HASH_FAILED");
  return JSON.parse(result.stdout);
}
async function clean(tx) {
  for (const model of cleanupOrder) await tx[model].deleteMany({});
  await tx.setting.deleteMany({ where: { key: { not: L.markerKey } } });
}
async function seed(tx, hashes) {
  for (const user of users) await tx.user.create({ data: { ...user, email: `${user.username}@cypress.invalid`, passwordHash: hashes[user.role === "OWNER" ? "owner" : "cashier"] } });
  await tx.category.createMany({ data: [
    { id: "cy-category-main", name: "Cypress Minuman", description: "Cypress baseline", sortOrder: 1 },
    { id: "cy-category-empty", name: "Cypress Kategori Kosong", description: "Cypress baseline", sortOrder: 2 },
  ] });
  for (const { quantity, ...product } of products) {
    await tx.product.create({ data: { ...product, categoryId: "cy-category-main", description: "Cypress baseline", trackStock: true } });
    const inventoryId = `cy-inv-${product.sku.toLowerCase()}`;
    await tx.inventory.create({ data: { id: inventoryId, productId: product.id, quantity, reservedQuantity: 0, lowStockThreshold: 2 } });
    await tx.inventoryMovement.create({ data: { id: `cy-move-${product.sku.toLowerCase()}`, inventoryId, productId: product.id, actorId: "cy-owner", type: "ADJUSTMENT", quantityBefore: 0, quantityDelta: quantity, quantityAfter: quantity, reason: "Cypress baseline" } });
  }
  await tx.customer.createMany({ data: Array.from({ length: 6 }, (_, i) => ({ id: `cy-customer-${i + 1}`, name: `Cypress Customer ${i + 1}`, phone: `08990000000${i + 1}`, email: `customer${i + 1}@cypress.invalid`, address: "Cypress testing only", active: true })) });
  await tx.diningTable.createMany({ data: [1, 2].map(i => ({ id: `cy-table-${i}`, number: `CY-0${i}`, capacity: 4, status: "AVAILABLE", active: true })) });
  for (const [key, value] of Object.entries(settings)) await tx.setting.create({ data: { id: `cy-setting-${key}`, key, value, description: "Cypress baseline" } });
}
async function changeFixture(lease, action) {
  if (!lease.mutation) L.fail("MUTATION_LEASE_REQUIRED");
  require("./guard.cjs").assertFlag(lease.env);
  if (!["seed", "reset", "cleanup"].includes(action)) L.fail("FIXTURE_ACTION_REJECTED");
  const hashes = action === "cleanup" ? null : passwordHashes(lease.env);
  const prisma = client(lease);
  try {
    await lease.check();
    await prisma.$transaction(async tx => {
      // Check the same transaction's marker before the first write.
      const marker = await tx.setting.findUnique({ where: { key: L.markerKey } });
      if (marker?.value !== lease.identity.marker) L.fail("TRANSACTION_MARKER_REJECTED");
      if (action === "seed") {
        for (const model of cleanupOrder) if (await tx[model].count()) L.fail("SEED_REQUIRES_EMPTY_DATABASE");
        if (await tx.setting.count({ where: { key: { not: L.markerKey } } })) L.fail("SEED_REQUIRES_EMPTY_DATABASE");
      } else await clean(tx);
      if (hashes) await seed(tx, hashes);
    }, { isolationLevel: "Serializable", timeout: 30000 });
    await lease.check();
  } finally { await prisma.$disconnect(); }
}
async function snapshot(lease) {
  await lease.check();
  const prisma = client(lease);
  try {
    const counts = {};
    for (const model of [...cleanupOrder, "setting"]) counts[model] = await prisma[model].count();
    const stock = await prisma.inventory.findMany({ select: { productId: true, quantity: true, reservedQuantity: true }, orderBy: { productId: "asc" } });
    const coffee = await prisma.product.findUnique({ where: { sku: "CY-COFFEE" }, select: { price: true, costPrice: true } });
    const migrations = await lease.connection.query("SELECT migration_name AS name, finished_at IS NOT NULL AS finished, rolled_back_at IS NULL AS valid FROM _prisma_migrations ORDER BY migration_name");
    const accountList = await prisma.user.findMany({ select: { username: true, role: true, active: true }, orderBy: { username: "asc" } });
    return { counts, stock, coffee: coffee ? { price: String(coffee.price), costPrice: String(coffee.costPrice) } : null, accounts: accountList, migrations: migrations.map(row => ({ name: row.name, finished: Boolean(row.finished), valid: Boolean(row.valid) })), marker: "verified" };
  } finally { await prisma.$disconnect(); }
}
function assertBaseline(value) {
  const expected = { inventoryMovement: 4, payment: 0, transactionItem: 0, transaction: 0, savedBillItem: 0, savedBill: 0, tableClaim: 0, productImage: 0, inventory: 4, product: 4, discount: 0, diningTable: 2, customer: 6, category: 2, user: 4, setting: 8 };
  assert.deepEqual(value.counts, expected);
  assert.deepEqual(value.coffee, { price: "18000", costPrice: "8000" });
  assert.deepEqual(value.stock, products.map(p => ({ productId: p.id, quantity: p.quantity, reservedQuantity: 0 })).sort((a, b) => a.productId.localeCompare(b.productId)));
  assert.equal(value.migrations.length, 7);
  assert.ok(value.migrations.every(row => row.finished && row.valid));
}
module.exports = { cleanupOrder, users, products, settings, client, changeFixture, snapshot, assertBaseline };
