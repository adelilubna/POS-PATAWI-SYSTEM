import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 120000 });
const ownerEmail = "demo-owner@patawi.local";
const ownerPassword = process.env.DEMO_OWNER_PASSWORD || "DemoOwnerStrong!2026";
const cashierEmail = "demo-kasir@patawi.local";
const cashierPassword = process.env.DEMO_CASHIER_PASSWORD || "DemoCashierStrong!2026";

async function login(page, email = ownerEmail, password = ownerPassword, role = "owner") {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "LOGIN", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/" + role + "/dashboard$"));
}
async function openManager(page) {
  await page.getByRole("button", { name: "Kelola Akun", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Kelola Akun", exact: true })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
}
function userRow(page, username) {
  return page.getByRole("row").filter({ hasText: username });
}
async function waitForMutation(page, path, method, work) {
  const response = page.waitForResponse((result) => result.url().endsWith(path) && result.request().method() === method);
  await work();
  const result = await response;
  expect(result.ok(), await result.text()).toBe(true);
  return result.json();
}

test("anonymous users and Cashiers cannot manage accounts through any endpoint", async ({ page, request }) => {
  for (const [path, method] of [
    ["/api/owner/users", "get"], ["/api/owner/users", "post"],
    ["/api/owner/users/unknown", "patch"], ["/api/owner/users/unknown/password", "post"],
  ]) expect((await request[method](path, method === "get" ? {} : { data: {} })).status()).toBe(401);
  await login(page, cashierEmail, cashierPassword, "cashier");
  await expect(page.getByRole("button", { name: "Kelola Akun", exact: true })).toHaveCount(0);
  for (const [path, method] of [
    ["/api/owner/users", "get"], ["/api/owner/users", "post"],
    ["/api/owner/users/unknown", "patch"], ["/api/owner/users/unknown/password", "post"],
  ]) expect((await page.request[method](path, method === "get" ? {} : { data: { role: "OWNER" } })).status()).toBe(403);
});

test("Owner creates and edits a Cashier, resets password, disables/reactivates access without losing sales", async ({ page, browser }, testInfo) => {
  const suffix = randomUUID().slice(0, 8);
  const username = "kasir-" + suffix;
  const email = username + "@patawi.local";
  const initialPassword = "AccountStrong!2026";
  const replacement = "ResetAccountStrong!2026";
  await login(page);
  await openManager(page);
  await page.getByRole("button", { name: "Tambah Akun", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Tambah Akun", exact: true });
  await form.getByLabel("Nama lengkap", { exact: true }).fill("Kasir Akun Uji");
  await form.getByLabel("Username", { exact: true }).pressSequentially(username);
  await expect(form.getByLabel("Username", { exact: true })).toHaveValue(username);
  await form.getByLabel("Email", { exact: true }).fill(email);
  await form.getByLabel("Password", { exact: true }).fill(initialPassword);
  await expect(form.getByLabel("Role", { exact: true })).toHaveValue("KASIR");
  const user = await waitForMutation(page, "/api/owner/users", "POST", () => form.getByRole("button", { name: "Simpan Akun", exact: true }).click());
  expect(user.passwordHash).toBeUndefined();
  expect(user.password).toBeUndefined();
  expect(user.sessionVersion).toBeUndefined();
  await expect(userRow(page, username)).toBeVisible();
  const listing = await (await page.request.get("/api/owner/users?search=" + username)).json();
  expect(listing.users[0].passwordHash).toBeUndefined();
  expect(listing.users[0].sessionVersion).toBeUndefined();
  const duplicate = await page.request.post("/api/owner/users", { data: { name: "Duplicate", username, email, password: initialPassword, role: "KASIR", active: true } });
  expect(duplicate.status()).toBe(409);

  const cashier = await browser.newPage();
  try {
    await login(cashier, email, initialPassword, "cashier");
    expect((await cashier.request.get("/api/owner/users")).status()).toBe(403);
    const catalog = await (await cashier.request.get("/api/pos/catalog")).json();
    const product = catalog.products.find((entry) => entry.sku === "PTW-02-01");
    const paid = await cashier.request.post("/api/pos/checkout", { data: {
      idempotencyKey: randomUUID(), customerId: "walk-in", customerName: "Uji Riwayat Akun",
      orderType: "TAKE_AWAY", paymentMethod: "CASH", paidAmount: product.price,
      items: [{ productId: product.id, quantity: 1 }],
    } });
    expect(paid.ok(), await paid.text()).toBe(true);
    const sale = await paid.json();

    await userRow(page, username).getByRole("button", { name: /^Edit / }).click();
    const edit = page.getByRole("dialog", { name: "Edit Akun", exact: true });
    await edit.getByLabel("Nama lengkap", { exact: true }).fill("Kasir Akun Diperbarui");
    await waitForMutation(page, "/api/owner/users/" + user.id, "PATCH", () => edit.getByRole("button", { name: "Simpan Akun", exact: true }).click());
    await expect(userRow(page, username).getByText("Kasir Akun Diperbarui", { exact: true })).toBeVisible();
    expect((await cashier.request.get("/api/cashier/me")).status()).toBe(200);

    await userRow(page, username).getByRole("button", { name: /^Reset password / }).click();
    const reset = page.getByRole("dialog", { name: "Reset Password", exact: true });
    await reset.getByLabel("Password baru", { exact: true }).fill(replacement);
    await reset.getByLabel("Konfirmasi password", { exact: true }).fill("MismatchPassword!2026");
    await reset.getByRole("button", { name: "Reset Password", exact: true }).click();
    await expect(reset.getByRole("alert")).toHaveText("Konfirmasi password tidak sesuai.");
    await reset.getByLabel("Konfirmasi password", { exact: true }).fill(replacement);
    await waitForMutation(page, "/api/owner/users/" + user.id + "/password", "POST", () => reset.getByRole("button", { name: "Reset Password", exact: true }).click());
    expect((await cashier.request.get("/api/cashier/me")).status()).toBe(401);
    expect((await cashier.request.post("/api/auth/login", { data: { email, password: initialPassword } })).status()).toBe(401);
    await login(cashier, email, replacement, "cashier");

    await userRow(page, username).getByRole("button", { name: /^Nonaktifkan / }).click();
    await waitForMutation(page, "/api/owner/users/" + user.id, "PATCH", () => page.getByRole("dialog", { name: "Nonaktifkan akun?" }).getByRole("button", { name: "Nonaktifkan", exact: true }).click());
    await expect(userRow(page, username).getByText("Nonaktif", { exact: true })).toBeVisible();
    expect((await cashier.request.get("/api/cashier/me")).status()).toBe(401);
    expect((await cashier.request.post("/api/auth/login", { data: { email, password: replacement } })).status()).toBe(401);
    const history = await page.request.get("/api/transactions/" + sale.id);
    expect(history.status()).toBe(200);
    const detail = await history.json();
    expect(detail.status).toBe("PAID");
    expect(detail.cashierName).toBe("Kasir Akun Uji");

    await userRow(page, username).getByRole("button", { name: /^Aktifkan / }).click();
    await waitForMutation(page, "/api/owner/users/" + user.id, "PATCH", () => page.getByRole("dialog", { name: "Aktifkan akun?" }).getByRole("button", { name: "Aktifkan", exact: true }).click());
    await expect(userRow(page, username).getByText("Aktif", { exact: true })).toBeVisible();
    expect((await cashier.request.get("/api/cashier/me")).status()).toBe(401);
    await login(cashier, email, replacement, "cashier");
    await page.screenshot({ path: testInfo.outputPath("owner-account-manager.png") });
  } finally { await cashier.close(); }
});

test("Owner can add another Owner and revoke their role; self-deactivation and self-demotion are blocked", async ({ page, browser }) => {
  await login(page);
  const users = await (await page.request.get("/api/owner/users")).json();
  const self = users.users.find((entry) => entry.email === ownerEmail);
  expect((await page.request.patch("/api/owner/users/" + self.id, { data: { active: false } })).status()).toBe(400);
  expect((await page.request.patch("/api/owner/users/" + self.id, { data: { role: "KASIR" } })).status()).toBe(400);
  expect((await page.request.patch("/api/owner/users/" + self.id, { data: { sessionVersion: 123 } })).status()).toBe(400);
  await openManager(page);
  await expect(userRow(page, "demo-owner").getByRole("button", { name: /^Nonaktifkan / })).toBeDisabled();
  const suffix = randomUUID().slice(0, 8);
  const username = "owner-" + suffix;
  const email = username + "@patawi.local";
  const password = "OwnerAccountStrong!2026";
  await page.getByRole("button", { name: "Tambah Akun", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Tambah Akun", exact: true });
  await form.getByLabel("Nama lengkap", { exact: true }).fill("Owner Tambahan");
  await form.getByLabel("Username", { exact: true }).fill(username);
  await form.getByLabel("Email", { exact: true }).fill(email);
  await form.getByLabel("Password", { exact: true }).fill(password);
  await form.getByLabel("Role", { exact: true }).selectOption("OWNER");
  const user = await waitForMutation(page, "/api/owner/users", "POST", () => form.getByRole("button", { name: "Simpan Akun", exact: true }).click());
  const other = await browser.newPage();
  try {
    await login(other, email, password);
    await expect(other.getByRole("button", { name: "Kelola Akun", exact: true })).toBeVisible();
    const update = await page.request.patch("/api/owner/users/" + user.id, { data: { role: "KASIR" } });
    expect(update.status()).toBe(200);
    expect((await other.request.get("/api/owner/users")).status()).toBe(401);
    await other.goto("/owner/dashboard");
    await expect(other).toHaveURL(/\/login$/);
    await login(other, email, password, "cashier");
    expect((await other.request.get("/api/owner/users")).status()).toBe(403);
  } finally { await other.close(); }
});
