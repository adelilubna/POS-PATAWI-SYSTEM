import { statSync } from "node:fs";

import { expect, test } from "@playwright/test";

async function login(page, email, password) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForURL(/\/(owner|cashier)\/dashboard$/);
}

test("owner login and role redirect", async ({ page }) => {
  await login(
    page,
    "demo-owner@patawi.local",
    "DemoOwnerStrong!2026",
  );
  await expect(page).toHaveURL(/\/owner\/dashboard$/);

  await page.goto("/cashier/dashboard");
  await expect(page).toHaveURL(/\/owner\/dashboard$/);
});

test("cashier login, direct URL protection, and logout", async ({
  page,
}) => {
  await login(
    page,
    "demo-kasir@patawi.local",
    "DemoCashierStrong!2026",
  );
  await expect(page).toHaveURL(/\/cashier\/dashboard$/);

  await page.goto("/owner/dashboard");
  await expect(page).toHaveURL(/\/cashier\/dashboard$/);

  await page.getByLabel("Menu profil").click();
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("POS cart, Save Bill, reopen, and checkout", async ({ page }) => {
  await login(
    page,
    "demo-kasir@patawi.local",
    "DemoCashierStrong!2026",
  );
  await page.goto("/cashier/pos");
  await expect(
    page.getByRole("heading", { name: "Point of Sale" }),
  ).toBeVisible();

  await page
    .locator("button")
    .filter({ hasText: "[DEMO] Kopi PATAWI" })
    .first()
    .click();
  await expect(page.getByText("1 item")).toBeVisible();

  await page.getByRole("button", { name: "Take Away" }).click();
  await page.getByRole("button", { name: "Save Bill" }).click();
  await expect(page.getByText(/Bill .* berhasil disimpan/)).toBeVisible();

  await page.getByRole("button", { name: "Saved Bills" }).click();
  await expect(
    page.getByRole("heading", { name: "Saved Bills" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Buka" }).first().click();
  await expect(page.getByText("1 item")).toBeVisible();

  await page.getByRole("button", { name: /Charge/ }).click();
  await page.getByLabel("Jumlah dibayar").fill("18000");
  await page.getByRole("button", { name: "Bayar" }).click();
  await expect(
    page.getByRole("heading", { name: "Pembayaran Berhasil" }),
  ).toBeVisible();
});

test("receipt preview and PDF output in 58mm and 80mm", async ({
  page,
}, testInfo) => {
  await login(
    page,
    "demo-kasir@patawi.local",
    "DemoCashierStrong!2026",
  );
  await page.goto("/cashier/history");
  await page.getByRole("button", { name: "Reprint" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Preview Struk" }),
  ).toBeVisible();

  await page.getByLabel("Ukuran printer").selectOption("58");
  await expect(page.locator(".receipt-58")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: testInfo.outputPath("receipt-58.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });

  await page.emulateMedia({ media: "screen" });
  await page.getByLabel("Ukuran printer").selectOption("80");
  await expect(page.locator(".receipt-80")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: testInfo.outputPath("receipt-80.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });

  expect(statSync(testInfo.outputPath("receipt-58.pdf")).size).toBeGreaterThan(
    1000,
  );
  expect(statSync(testInfo.outputPath("receipt-80.pdf")).size).toBeGreaterThan(
    1000,
  );
});
