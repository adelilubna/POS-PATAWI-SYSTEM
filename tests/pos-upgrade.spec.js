import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

async function login(page, owner = false) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(owner ? "demo-owner@patawi.local" : "demo-kasir@patawi.local");
  await page.getByLabel("Password", { exact: true }).fill(owner ? (process.env.DEMO_OWNER_PASSWORD || "DemoOwnerStrong!2026") : (process.env.DEMO_CASHIER_PASSWORD || "DemoCashierStrong!2026"));
  await page.getByRole("button", { name: "LOGIN", exact: true }).click();
  await expect(page).toHaveURL(owner ? /owner\/dashboard$/ : /cashier\/dashboard$/);
}

test("payment endpoints require a session", async ({ request }) => {
  expect((await request.get("/api/payments/midtrans")).status()).toBe(401);
  expect((await request.post("/api/payments/midtrans/unknown/status")).status()).toBe(401);
});

test("owner navigation contains only Dashboard on desktop and mobile", async ({ page }, testInfo) => {
  await login(page, true);
  const navigation = page.getByRole("navigation", { name: "Navigasi utama" });
  await expect(navigation.getByRole("link")).toHaveText(["Dashboard"]);
  await expect(page.getByText("Total Pendapatan", { exact: true })).toBeVisible();
  await expect(page.getByText("Total Transaksi", { exact: true })).toBeVisible();
  await expect(page.getByText("Produk Aktif", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Produk Paling Banyak Terjual" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("owner-dashboard.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Buka navigasi").click();
  await expect(navigation.getByRole("link")).toHaveText(["Dashboard"]);
});

test("catalog, named customer, tables, cash stock depletion and owner sales stay connected", async ({ page, browser }, testInfo) => {
  await page.route("https://images.unsplash.com/**", (route) => route.abort());
  await login(page);
  await expect(page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link")).toHaveText(["Dashboard", "POS", "Inventori Stok"]);
  await page.goto("/cashier/pos");
  await expect(page.getByRole("tab")).toHaveText(["All Items", "Coffee-Free", "Frappe Drink", "Refreshing Coffee", "Cheesecake", "Slice Cake", "Cake & Pastry"]);
  await expect(page.getByLabel("Nama Customer")).toBeVisible();
  await expect(page.getByLabel("Nomor Meja")).toHaveCount(1);
  await expect(page.getByLabel("Nomor Meja").locator("option")).toHaveCount(11); // blank and tables 1–10
  await page.getByRole("button", { name: "Take Away", exact: true }).click();
  await expect(page.getByLabel("Nomor Meja")).toHaveCount(0);
  await page.getByRole("button", { name: "Dine In", exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath("pos-desktop.png"), fullPage: true });
  const catalog = await (await page.request.get("/api/pos/catalog")).json();
  const product = catalog.products.find((entry) => entry.sku === "PTW-01-01");
  const table = catalog.tables.find((entry) => entry.number === "1");
  expect(product.stockQuantity).toBe(30);
  expect(catalog.products.filter((entry) => entry.sku.startsWith("PTW-"))).toHaveLength(33);
  const body = {
    idempotencyKey: randomUUID(), customerName: "Uji Stok Nol", customerId: "walk-in",
    orderType: "DINE_IN", tableId: table.id,
    items: [{ productId: product.id, quantity: 30 }], paymentMethod: "CASH", paidAmount: 810000,
  };
  const paid = await page.request.post("/api/pos/checkout", { data: body });
  expect(paid.ok(), await paid.text()).toBe(true);
  const transaction = await paid.json();
  const replay = await (await page.request.post("/api/pos/checkout", { data: body })).json();
  expect(replay.id).toBe(transaction.id);
  expect(replay.idempotent).toBe(true);
  const receipt = await (await page.request.get("/api/transactions/" + transaction.id + "/receipt")).json();
  expect(receipt.transaction.customerName).toBe("Uji Stok Nol");
  const after = await (await page.request.get("/api/pos/catalog")).json();
  expect(after.products.find((entry) => entry.id === product.id).stockQuantity).toBe(0);
  expect(after.tables.find((entry) => entry.id === table.id).status).toBe("AVAILABLE");
  await page.reload();
  const card = page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Chocolade Melk", exact: true }) });
  await expect(card).toBeDisabled();
  await expect(card.getByText("Habis", { exact: true })).toBeVisible();
  await expect(card.locator("img")).toHaveAttribute("src", "/images/menu-placeholder.svg");
  const forbidden = await page.request.post("/api/pos/checkout", { data: { ...body, idempotencyKey: randomUUID(), paymentMethod: "QRIS", paymentConfirmed: true } });
  expect(forbidden.status()).toBe(400);
  const owner = await browser.newPage();
  try {
    await login(owner, true);
    await expect(owner.getByText(transaction.transactionNumber, { exact: true })).toBeVisible();
  } finally { await owner.close(); }
});

test("Snap popup resumes after reload and verifies the backend before showing success", async ({ page }) => {
  let attempt = null;
  let settled = false;
  let posted = null;
  await page.route("https://images.unsplash.com/**", (route) => route.abort());
  await page.route("https://app.sandbox.midtrans.com/snap/snap.js", (route) => route.fulfill({
    contentType: "text/javascript",
    body: "window.snap={pay:function(token,options){window.__snapToken=token;window.__snapCallbacks=options;}};",
  }));
  await page.route("**/api/payments/midtrans", async (route) => {
    if (route.request().method() === "POST") {
      posted = route.request().postDataJSON();
      attempt = {
        id: "qris-ui-test", transactionNumber: "QRIS-UI-TEST", status: "PENDING",
        gatewayStatus: "pending", token: "sandbox-test-token", clientKey: "SB-Mid-client-test",
        totalAmount: 25000, expiresAt: new Date(Date.now() + 900000).toISOString(),
      };
      await route.fulfill({ status: 201, json: attempt });
    } else {
      await route.fulfill({ json: { clientKey: "SB-Mid-client-test", transactions: attempt ? [attempt] : [] } });
    }
  });
  await page.route("**/api/payments/midtrans/qris-ui-test/status", (route) => route.fulfill({
    json: { ...attempt, status: settled ? "PAID" : "PENDING", paidAt: settled ? new Date().toISOString() : null, changeAmount: 0 },
  }));
  await page.route("**/api/transactions/qris-ui-test/receipt", (route) => route.fulfill({ status: 404, json: { error: "Struk simulasi" } }));
  await login(page);
  await page.goto("/cashier/pos");
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Jawa", exact: true }) }).click();
  await page.getByLabel("Nama Customer").fill("QRIS Guest");
  await page.getByRole("button", { name: "Take Away", exact: true }).click();
  await page.getByLabel("Metode pembayaran").selectOption("QRIS");
  await page.getByRole("button", { name: /Charge/ }).click();
  await expect.poll(() => page.evaluate(() => window.__snapToken)).toBe("sandbox-test-token");
  expect(posted.customerName).toBe("QRIS Guest");
  expect(posted.paymentConfirmed).toBeUndefined();
  // A browser success callback alone is insufficient: backend is still pending.
  await page.evaluate(() => window.__snapCallbacks.onSuccess({ transaction_status: "settlement" }));
  await expect(page.getByRole("heading", { name: "Pembayaran Berhasil" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Buka QRIS", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Buka QRIS", exact: true }).click();
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Garota", exact: true }) }).click();
  settled = true;
  await page.getByRole("button", { name: "Cek status", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pembayaran Berhasil" })).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(page.getByText("1 item", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tambah Garota", exact: true })).toBeVisible();
});

test("reference POS uses a compact four-column menu and keeps billing actions visible", async ({ page }, testInfo) => {
  await page.route("https://images.unsplash.com/**", (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page);
  await page.goto("/cashier/pos");
  const catalog = page.getByRole("region", { name: "Katalog menu" });
  const billing = page.getByRole("complementary", { name: "Billing" });
  await expect(catalog.getByRole("heading", { level: 3 })).toHaveCount(33);
  const columns = await catalog.locator("button:has(h3)").evaluateAll((buttons) => buttons.slice(0, 4).map((button) => Math.round(button.getBoundingClientRect().top)));
  expect(new Set(columns).size).toBe(1);
  const gallery = await catalog.boundingBox();
  const bill = await billing.boundingBox();
  expect(gallery.x + gallery.width).toBeLessThan(bill.x);
  expect(Math.abs(gallery.height - bill.height)).toBeLessThan(2);
  expect(bill.height).toBeLessThan(850);
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Jawa", exact: true }) }).click();
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Garota", exact: true }) }).click();
  await page.getByLabel("Nama Customer").fill("Customer Patawi");
  await expect(billing.getByRole("button", { name: /Charge/ })).toBeInViewport({ ratio: 1 });
  await expect(billing.getByRole("button", { name: "Save Bill", exact: true })).toBeVisible();
  await expect(billing.getByRole("button", { name: "Print Bill", exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("pos-reference-desktop.png") });
  await page.getByRole("tab", { name: "Coffee-Free", exact: true }).click();
  await expect(catalog.getByRole("heading", { level: 3 })).toHaveCount(2);
  await page.getByRole("tab", { name: "All Items", exact: true }).click();
  await billing.getByRole("button", { name: "Clear sale", exact: true }).click();
  await expect(billing.getByText("0 item", { exact: true })).toBeVisible();
  await expect(billing.getByRole("button", { name: /Charge/ })).toBeDisabled();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(billing.getByRole("button", { name: /Charge/ })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /Charge/ }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("pos-reference-mobile.png") });
});

test("a failed catalog request shows retry instead of remaining in loading", async ({ page }) => {
  let fail = true;
  await page.route("**/api/pos/catalog", (route) => fail
    ? route.fulfill({ status: 503, json: { error: "Katalog sedang tidak tersedia." } })
    : route.continue());
  await page.route("https://images.unsplash.com/**", (route) => route.abort());
  await login(page);
  await page.goto("/cashier/pos");
  await expect(page.getByRole("heading", { name: "Menu belum dapat dimuat" })).toBeVisible();
  await expect(page.getByRole("status", { name: "Memuat POS" })).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Coba lagi", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Jawa", exact: true })).toBeVisible();
});
