const assert = require("node:assert/strict");
const L = require("./local.cjs");
const G = require("./guard.cjs");
const F = require("./fixtures.cjs");
const { spawnSync } = require("node:child_process");
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

async function auditBaseline(lease) {
  const prisma = F.client(lease);
  try {
    const accounts = await prisma.user.findMany({ orderBy: { username: "asc" } });
    assert.deepEqual(accounts.map(({ id, name, username, role, active }) => ({ id, name, username, role, active })), [...F.users].sort((a, b) => a.username.localeCompare(b.username)));
    const checked = spawnSync(process.execPath, ["--conditions=react-server", L.path.join(__dirname, "hash-passwords.mjs")], {
      input: JSON.stringify({ operation: "verifyStored", records: accounts.map(account => ({ hash: account.passwordHash, password: lease.env[account.role === "OWNER" ? "PATAWI_CYPRESS_OWNER_PASSWORD" : "PATAWI_CYPRESS_CASHIER_PASSWORD"] })) }), encoding: "utf8", windowsHide: true,
    });
    assert.equal(checked.status, 0);
    assert.equal(JSON.parse(checked.stdout).verified, 4);
    const settings = await prisma.setting.findMany({ where: { key: { not: L.markerKey } }, select: { key: true, value: true } });
    assert.deepEqual(Object.fromEntries(settings.map(row => [row.key, row.value])), F.settings);
    const categories = await prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: { id: "asc" } });
    assert.equal(categories.find(row => row.id === "cy-category-empty")._count.products, 0);
    assert.equal(categories.find(row => row.id === "cy-category-main")._count.products, 4);
    const products = await prisma.product.findMany({ orderBy: { id: "asc" } });
    assert.equal(products.length, 4);
    for (const expected of F.products) {
      const actual = products.find(row => row.id === expected.id);
      for (const key of ["name", "sku", "active"]) assert.equal(actual[key], expected[key]);
      assert.equal(actual.trackStock, true);
      assert.equal(String(actual.price), expected.price);
      assert.equal(String(actual.costPrice), expected.costPrice);
    }
    const tables = await prisma.diningTable.findMany();
    assert.equal(tables.length, 2);
    assert.ok(tables.every(row => row.active && row.status === "AVAILABLE" && row.number.startsWith("CY-")));
    const customers = await prisma.customer.findMany();
    assert.equal(customers.length, 6);
    assert.ok(customers.every(row => row.active && row.name.startsWith("Cypress ")));
  } finally { await prisma.$disconnect(); }
  // Same URL-based adapter construction as the application; no app singleton or app environment imported.
  const applicationAdapter = new PrismaClient({ adapter: new PrismaMariaDb(lease.env.PATAWI_CYPRESS_DATABASE_URL) });
  try { assert.equal(await applicationAdapter.user.count(), 4); }
  finally { await applicationAdapter.$disconnect(); }
}


async function safety() {
  const env = L.config();
  const identity = L.readIdentity();
  const url = env.PATAWI_CYPRESS_DATABASE_URL;
  const beforeLease = await G.openGuard({ mutation: true });
  let before;
  const proofs = [];
  try {
    before = await F.snapshot(beforeLease);
    F.assertBaseline(before);
    await auditBaseline(beforeLease);
    const previous = process.env.DATABASE_URL;
    try {
      process.env.DATABASE_URL = "mysql://unused:synthetic@invalid/unused";
      const child = await G.nextEnvironment(beforeLease);
      assert.equal(child.DATABASE_URL, env.PATAWI_CYPRESS_DATABASE_URL);
      assert.equal(child.SESSION_SECRET, env.PATAWI_CYPRESS_SESSION_SECRET);
    } finally {
      if (previous === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previous;
    }
    proofs.push("stored_passwords_verified_by_application_helper", "baseline_values_and_flags_verified", "application_prisma_url_adapter_verified", "next_environment_uses_only_testing_url");
    await assert.rejects(() => G.openGuard(), /RUNNER_ALREADY_LOCKED/);
    proofs.push("second_local_runner_rejected");
    const other = await L.driver.createConnection(beforeLease.options);
    try {
      const lock = await other.query("SELECT GET_LOCK(?, 0) AS acquired", [L.lockName]);
      assert.equal(Number(lock[0].acquired), 0);
      proofs.push("second_mysql_advisory_lock_rejected");
    } finally { await other.end(); }
  } finally { await beforeLease.close(); }
  let mutationCallbacks = 0;
  const attempts = [
    ["wrong_host", { ...env, PATAWI_CYPRESS_DATABASE_URL: url.replace("127.0.0.1", "localhost") }, identity, /TARGET_HOST_REJECTED/],
    ["port_3306", { ...env, PATAWI_CYPRESS_DATABASE_URL: url.replace(":3308/", ":3306/") }, identity, /TARGET_PORT_REJECTED/],
    ["wrong_schema", { ...env, PATAWI_CYPRESS_DATABASE_URL: url.replace(/\/patawi_cypress$/, "/patawi_main") }, identity, /TARGET_SCHEMA_REJECTED/],
    ["reset_flag_disabled", { ...env, PATAWI_CYPRESS_ALLOW_RESET: "false" }, identity, /RESET_NOT_EXPLICITLY_ALLOWED/],
    ["wrong_database_account", { ...env, PATAWI_CYPRESS_DATABASE_URL: url.replace(L.databaseUser, "other_account") }, identity, /TARGET_USER_REJECTED/],
    ["invalid_marker_readonly_check", env, { ...identity, marker: "invalid-marker-for-negative-verification" }, /DATABASE_MARKER_REJECTED/],
    ["wrong_instance_readonly_check", env, { ...identity, serverUuid: "00000000-0000-0000-0000-000000000000" }, /CONNECTED_INSTANCE_REJECTED/],
  ];
  for (const [name, environment, expectedIdentity, error] of attempts) {
    await assert.rejects(() => G.guardedOperation(async () => { mutationCallbacks++; }, { environment, identity: expectedIdentity }), error);
    proofs.push(`${name}_rejected`);
  }
  assert.equal(mutationCallbacks, 0);
  const afterLease = await G.openGuard();
  try {
    const grants = await afterLease.connection.query("SHOW GRANTS FOR CURRENT_USER()");
    const statements = grants.map(row => Object.values(row)[0]);
    assert.ok(statements.every(text => /^GRANT USAGE ON \*\.\*/.test(text) || text.includes("ON `patawi_cypress`.* TO")));
    assert.ok(!statements.some(text => /WITH GRANT OPTION|ALL PRIVILEGES|SUPER|FILE|SHUTDOWN/.test(text)));
    assert.deepEqual(await F.snapshot(afterLease), before);
    proofs.push("schema_only_privileges_verified", "negative_checks_no_data_changes");
  } finally { await afterLease.close(); }
  return { result: "PASS", proofs, mutationCallbacks, protectedInstanceConnections: 0 };
}
async function addRelatedData(lease) {
  await lease.check();
  const prisma = F.client(lease);
  try {
    await prisma.$transaction(async tx => {
      await tx.discount.create({ data: { id: "cy-proof-discount", name: "Cypress reset proof", code: "CY-PROOF", type: "FIXED", value: 1000 } });
      await tx.productImage.create({ data: { id: "cy-proof-image", productId: "cy-coffee", url: "/cypress-reset-proof.png" } });
      await tx.transaction.create({ data: { id: "cy-proof-transaction", transactionNumber: "CY-PROOF-TX", idempotencyKey: "CY-PROOF-KEY", cashierId: "cy-cashier-a", cashierName: "Cypress Kasir A", customerId: "cy-customer-1", tableId: "cy-table-1", discountId: "cy-proof-discount", orderType: "DINE_IN", status: "PAID", subtotal: 18000, totalAmount: 17000, discountAmount: 1000, paidAmount: 20000, changeAmount: 3000 } });
      await tx.transactionItem.create({ data: { id: "cy-proof-item", transactionId: "cy-proof-transaction", productId: "cy-coffee", productName: "Cypress Kopi", quantity: 1, unitPrice: 18000, costPrice: 8000, totalPrice: 18000 } });
      await tx.payment.create({ data: { id: "cy-proof-payment", transactionId: "cy-proof-transaction", method: "CASH", status: "CONFIRMED", amount: 20000 } });
      await tx.inventoryMovement.create({ data: { id: "cy-proof-movement", inventoryId: "cy-inv-cy-coffee", productId: "cy-coffee", actorId: "cy-cashier-a", transactionId: "cy-proof-transaction", type: "SALE", quantityBefore: 10, quantityDelta: -1, quantityAfter: 9, reason: "Cypress reset proof" } });
      await tx.inventory.update({ where: { productId: "cy-coffee" }, data: { quantity: 9, reservedQuantity: 2 } });
      await tx.savedBill.create({ data: { id: "cy-proof-bill", billNumber: "CY-PROOF-BILL", cashierId: "cy-cashier-b", customerId: "cy-customer-2", tableId: "cy-table-2", discountId: "cy-proof-discount", orderType: "DINE_IN" } });
      await tx.savedBillItem.create({ data: { id: "cy-proof-bill-item", savedBillId: "cy-proof-bill", productId: "cy-coffee", productName: "Cypress Kopi", quantity: 2, unitPrice: 18000, totalPrice: 36000 } });
      await tx.tableClaim.create({ data: { id: "cy-proof-claim", tableId: "cy-table-2", claimKey: "CY-PROOF-CLAIM", expiresAt: new Date(Date.now() + 60000) } });
    });
  } finally { await prisma.$disconnect(); }
}
async function lifecycle() {
  return G.guardedOperation(async lease => {
    const baseline = await F.snapshot(lease);
    F.assertBaseline(baseline);
    await addRelatedData(lease);
    const dirty = await F.snapshot(lease);
    assert.equal(dirty.counts.transaction, 1);
    assert.equal(dirty.counts.savedBill, 1);
    assert.equal(dirty.counts.payment, 1);
    assert.equal(dirty.counts.tableClaim, 1);
    await F.changeFixture(lease, "cleanup");
    const clean = await F.snapshot(lease);
    for (const [model, count] of Object.entries(clean.counts)) assert.equal(count, model === "setting" ? 1 : 0);
    assert.deepEqual(clean.migrations, baseline.migrations);
    await F.changeFixture(lease, "seed");
    const seeded = await F.snapshot(lease);
    F.assertBaseline(seeded);
    assert.deepEqual(seeded, baseline);
    await addRelatedData(lease);
    await F.changeFixture(lease, "reset");
    const reset = await F.snapshot(lease);
    F.assertBaseline(reset);
    assert.deepEqual(reset, baseline);
    await F.changeFixture(lease, "reset");
    assert.deepEqual(await F.snapshot(lease), baseline);
    return { result: "PASS", relatedForeignKeyGraphRemoved: true, cleanupPreservedMarkerAndMigrations: true, seedRestoredBaseline: true, resetRestoredChangedStockAndRelations: true, repeatedResetConsistent: true, finalBaseline: reset };
  });
}
module.exports = { safety, lifecycle };
