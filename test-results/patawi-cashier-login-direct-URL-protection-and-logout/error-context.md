# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: patawi.spec.js >> cashier login, direct URL protection, and logout
- Location: tests\patawi.spec.js:25:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.waitForURL: Test timeout of 30000ms exceeded.
=========================== logs ===========================
waiting for navigation until "load"
============================================================
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - main [ref=e2]:
    - generic [ref=e4]:
      - img "PATAWI POS" [ref=e5]
      - generic [ref=e6]:
        - heading "Masuk ke PATAWI POS" [level=1] [ref=e7]
        - paragraph [ref=e8]: Gunakan akun Owner atau Kasir yang telah dibuat oleh administrator.
      - generic [ref=e9]:
        - generic [ref=e10]:
          - generic [ref=e11]: Email
          - textbox "Email" [required] [ref=e12]
        - generic [ref=e13]:
          - generic [ref=e14]: Password
          - textbox "Password" [required] [ref=e15]
        - alert [ref=e16]: Terjadi kesalahan saat masuk. Silakan coba lagi.
        - button "Masuk" [ref=e17]
  - generic "Notifikasi"
  - generic [ref=e20]:
    - generic [ref=e21]: Drag to move the badge to another corner. To move it with a keyboard, open Preferences and choose Position.
    - button "Open Next.js Dev Tools" [ref=e24]
  - alert [ref=e28]
```

# Test source

```ts
  1   | import { statSync } from "node:fs";
  2   | 
  3   | import { expect, test } from "@playwright/test";
  4   | 
  5   | async function login(page, email, password) {
  6   |   await page.goto("/login");
  7   |   await page.getByLabel("Email").fill(email);
  8   |   await page.getByLabel("Password").fill(password);
  9   |   await page.getByRole("button", { name: "Masuk" }).click();
> 10  |   await page.waitForURL(/\/(owner|cashier)\/dashboard$/);
      |              ^ Error: page.waitForURL: Test timeout of 30000ms exceeded.
  11  | }
  12  | 
  13  | test("owner login and role redirect", async ({ page }) => {
  14  |   await login(
  15  |     page,
  16  |     "demo-owner@patawi.local",
  17  |     "DemoOwnerStrong!2026",
  18  |   );
  19  |   await expect(page).toHaveURL(/\/owner\/dashboard$/);
  20  | 
  21  |   await page.goto("/cashier/dashboard");
  22  |   await expect(page).toHaveURL(/\/owner\/dashboard$/);
  23  | });
  24  | 
  25  | test("cashier login, direct URL protection, and logout", async ({
  26  |   page,
  27  | }) => {
  28  |   await login(
  29  |     page,
  30  |     "demo-kasir@patawi.local",
  31  |     "DemoCashierStrong!2026",
  32  |   );
  33  |   await expect(page).toHaveURL(/\/cashier\/dashboard$/);
  34  | 
  35  |   await page.goto("/owner/dashboard");
  36  |   await expect(page).toHaveURL(/\/cashier\/dashboard$/);
  37  | 
  38  |   await page.getByLabel("Menu profil").click();
  39  |   await page.getByRole("button", { name: "Keluar" }).click();
  40  |   await expect(page).toHaveURL(/\/login$/);
  41  | });
  42  | 
  43  | test("POS cart, Save Bill, reopen, and checkout", async ({ page }) => {
  44  |   await login(
  45  |     page,
  46  |     "demo-kasir@patawi.local",
  47  |     "DemoCashierStrong!2026",
  48  |   );
  49  |   await page.goto("/cashier/pos");
  50  |   await expect(
  51  |     page.getByRole("heading", { name: "Point of Sale" }),
  52  |   ).toBeVisible();
  53  | 
  54  |   await page
  55  |     .locator("button")
  56  |     .filter({ hasText: "[DEMO] Kopi PATAWI" })
  57  |     .first()
  58  |     .click();
  59  |   await expect(page.getByText("1 item")).toBeVisible();
  60  | 
  61  |   await page.getByRole("button", { name: "Take Away" }).click();
  62  |   await page.getByRole("button", { name: "Save Bill" }).click();
  63  |   await expect(page.getByText(/Bill .* berhasil disimpan/)).toBeVisible();
  64  | 
  65  |   await page.getByRole("button", { name: "Saved Bills" }).click();
  66  |   await expect(
  67  |     page.getByRole("heading", { name: "Saved Bills" }),
  68  |   ).toBeVisible();
  69  |   await page.getByRole("button", { name: "Buka" }).first().click();
  70  |   await expect(page.getByText("1 item")).toBeVisible();
  71  | 
  72  |   await page.getByRole("button", { name: /Charge/ }).click();
  73  |   await page.getByLabel("Jumlah dibayar").fill("18000");
  74  |   await page.getByRole("button", { name: "Bayar" }).click();
  75  |   await expect(
  76  |     page.getByRole("heading", { name: "Pembayaran Berhasil" }),
  77  |   ).toBeVisible();
  78  | });
  79  | 
  80  | test("receipt preview and PDF output in 58mm and 80mm", async ({
  81  |   page,
  82  | }, testInfo) => {
  83  |   await login(
  84  |     page,
  85  |     "demo-kasir@patawi.local",
  86  |     "DemoCashierStrong!2026",
  87  |   );
  88  |   await page.goto("/cashier/history");
  89  |   await page.getByRole("button", { name: "Reprint" }).first().click();
  90  |   await expect(
  91  |     page.getByRole("heading", { name: "Preview Struk" }),
  92  |   ).toBeVisible();
  93  | 
  94  |   await page.getByLabel("Ukuran printer").selectOption("58");
  95  |   await expect(page.locator(".receipt-58")).toBeVisible();
  96  |   await page.emulateMedia({ media: "print" });
  97  |   await page.pdf({
  98  |     path: testInfo.outputPath("receipt-58.pdf"),
  99  |     preferCSSPageSize: true,
  100 |     printBackground: true,
  101 |   });
  102 | 
  103 |   await page.emulateMedia({ media: "screen" });
  104 |   await page.getByLabel("Ukuran printer").selectOption("80");
  105 |   await expect(page.locator(".receipt-80")).toBeVisible();
  106 |   await page.emulateMedia({ media: "print" });
  107 |   await page.pdf({
  108 |     path: testInfo.outputPath("receipt-80.pdf"),
  109 |     preferCSSPageSize: true,
  110 |     printBackground: true,
```