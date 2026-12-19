import { randomUUID } from "node:crypto";
import { readFileSync, statSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { SignJWT } from "jose";

const OWNER_EMAIL = "demo-owner@patawi.local";
const CASHIER_EMAIL = "demo-kasir@patawi.local";
const OWNER_PASSWORD = process.env.DEMO_OWNER_PASSWORD || "DemoOwnerStrong!2026";
const CASHIER_PASSWORD = process.env.DEMO_CASHIER_PASSWORD || "DemoCashierStrong!2026";

async function login(page, email, password) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "LOGIN", exact: true }).click();
  await expect(page).toHaveURL(/\/(owner|cashier)\/dashboard$/);
}

async function getDemoProduct(request) {
  const response = await request.get("/api/pos/catalog");
  await expect(response).toBeOK();
  const catalog = await response.json();
  const product = catalog.products.find(({ sku }) => sku === "PTW-02-01");
  expect(product, "Seed the isolated test database with DEMO data").toBeTruthy();
  return product;
}

test("owner login and role redirect", async ({ page }) => {
  await login(page, OWNER_EMAIL, OWNER_PASSWORD);
  await expect(page).toHaveURL(/\/owner\/dashboard$/);
  await page.goto("/cashier/dashboard");
  await expect(page).toHaveURL(/\/owner\/dashboard$/);
});

test("cashier login, direct URL protection, and logout", async ({ page }) => {
  await login(page, CASHIER_EMAIL, CASHIER_PASSWORD);
  await expect(page).toHaveURL(/\/cashier\/dashboard$/);
  await page.goto("/owner/dashboard");
  await expect(page).toHaveURL(/\/cashier\/dashboard$/);
  await page.getByLabel("Menu profil").click();
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/cashier/pos");
  await expect(page).toHaveURL(/\/login$/);
});

test("a stale session can return to login without a redirect loop", async ({ page, context, baseURL }) => {
  const secret = process.env.SESSION_SECRET || "0123456789abcdef0123456789abcdef";
  const token = await new SignJWT({ userId: randomUUID(), role: "KASIR" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(secret));
  await context.addCookies([{ name: "patawi_session", value: token, url: baseURL }]);
  await page.goto("/cashier/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "LOGIN", exact: true })).toBeVisible();
});

test("POS saves, reopens, and checks out the edited cart", async ({ page }) => {
  await login(page, CASHIER_EMAIL, CASHIER_PASSWORD);
  await page.goto("/cashier/pos");
  await expect(page.getByRole("heading", { name: "Point of Sale" })).toBeVisible();
  await page.locator("button").filter({ hasText: "Jawa" }).first().click();
  await expect(page.getByText("1 item", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Take Away", exact: true }).click();
  await page.getByLabel("Diskon", { exact: true }).selectOption("FIXED");
  await page.getByLabel("Nilai", { exact: true }).fill("1000");
  const savedResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/pos/bills") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save Bill", exact: true }).click();
  const response = await savedResponse;
  expect(response.ok(), await response.text()).toBe(true);
  const bill = await response.json();
  await expect(page.getByText(`Bill ${bill.billNumber} berhasil disimpan.`)).toBeVisible();
  await expect(page.getByLabel("Diskon", { exact: true })).toHaveValue("");

  await page.getByRole("button", { name: "Saved Bills", exact: true }).click();
  const savedBill = page.locator("article").filter({ hasText: bill.billNumber });
  await savedBill.getByRole("button", { name: "Buka", exact: true }).click();
  await page.getByRole("button", { name: "Tambah Jawa", exact: true }).click();
  await page.getByText("Tambah catatan", { exact: true }).click();
  await page.getByLabel("Catatan item", { exact: true }).fill("Less sugar after reopening");
  await page.getByLabel("Nilai", { exact: true }).fill("2000");

  await page.getByRole("button", { name: /Charge/ }).click();
  await page.getByLabel("Jumlah dibayar", { exact: true }).fill("50000");
  const checkoutResponse = page.waitForResponse((result) => result.url().endsWith("/api/pos/checkout"));
  await page.getByRole("button", { name: "Bayar", exact: true }).click();
  const paidResponse = await checkoutResponse;
  expect(paidResponse.ok(), await paidResponse.text()).toBe(true);
  const transaction = await paidResponse.json();
  await expect(page.getByRole("heading", { name: "Pembayaran Berhasil" })).toBeVisible();

  const detailResponse = await page.request.get(`/api/transactions/${transaction.id}`);
  await expect(detailResponse).toBeOK();
  const detail = await detailResponse.json();
  expect(detail.items).toHaveLength(1);
  expect(detail.items[0].quantity).toBe(2);
  expect(detail.items[0].note).toBe("Less sugar after reopening");
  expect(detail.discountAmount).toBe(2000);
  expect(detail.totalAmount).toBe(48000);
});

test("receipt preview and PDF output in 58mm and 80mm", async ({ page }, testInfo) => {
  await login(page, CASHIER_EMAIL, CASHIER_PASSWORD);
  const product = await getDemoProduct(page.request);
  const checkoutResponse = await page.request.post("/api/pos/checkout", {
    data: {
      idempotencyKey: randomUUID(), orderType: "TAKE_AWAY", customerId: "walk-in",
      items: [{ productId: product.id, quantity: 1 }], paymentMethod: "CASH", paidAmount: 50000,
    },
  });
  await expect(checkoutResponse).toBeOK();
  const transaction = await checkoutResponse.json();
  await page.goto("/cashier/history");
  const row = page.getByRole("row").filter({ hasText: transaction.transactionNumber });
  await row.getByRole("button", { name: "Reprint", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Preview Struk" })).toBeVisible();

  for (const width of ["58", "80"]) {
    await page.emulateMedia({ media: "screen" });
    await page.getByLabel("Ukuran printer", { exact: true }).selectOption(width);
    await expect(page.locator(`.receipt-${width}`)).toBeVisible();
    await page.emulateMedia({ media: "print" });
    const path = testInfo.outputPath(`receipt-${width}.pdf`);
    await page.pdf({ path, preferCSSPageSize: true, printBackground: true });
    expect(statSync(path).size).toBeGreaterThan(1000);
    const pdf = readFileSync(path, "latin1");
    const pages = [...pdf.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
    expect(pages, "A short receipt should fit on one page").toHaveLength(1);
    expect(Math.abs(Number(pages[0][1]) - Number(width) * 72 / 25.4)).toBeLessThan(2);
  }
});
