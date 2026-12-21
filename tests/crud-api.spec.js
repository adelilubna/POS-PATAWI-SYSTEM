import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

async function login(request, role = "owner") {
  const response = await request.post("/api/auth/login", { data: {
    email: role === "owner" ? "demo-owner@patawi.local" : "demo-kasir@patawi.local",
    password: role === "owner" ? (process.env.DEMO_OWNER_PASSWORD || "DemoOwnerStrong!2026") : (process.env.DEMO_CASHIER_PASSWORD || "DemoCashierStrong!2026"),
  } });
  expect(response.status()).toBe(200);
}
const suffix = () => randomUUID().slice(0, 8);

test("Postman-style login and Owner CRUD work without an Origin header", async ({ request }) => {
  await login(request);
  const tag = suffix();
  const categoryResponse = await request.post("/api/owner/categories", { data: { name: "API category " + tag, active: false } });
  expect(categoryResponse.status()).toBe(201);
  const category = await categoryResponse.json();
  const input = { name: "API Coffee " + tag, sku: "API-" + tag, categoryId: category.id, price: 25000, costPrice: 10000, quantity: 10, trackStock: true, active: true };
  const created = await request.post("/api/owner/products", { data: input });
  expect(created.status()).toBe(201);
  const product = await created.json();
  expect((await request.get("/api/owner/products/" + product.id)).status()).toBe(200);
  const duplicate = await request.post("/api/owner/products", { data: input });
  expect(duplicate.status()).toBe(409);
  expect(await duplicate.text()).not.toMatch(/Prisma|INSERT INTO|passwordHash|mysql:\/\//);
  const edited = await request.patch("/api/owner/products/" + product.id, { data: { name: "Edited " + tag, quantity: 8 } });
  expect(edited.status()).toBe(200);
  const detail = await (await request.get("/api/owner/products/" + product.id)).json();
  expect(detail.name).toBe("Edited " + tag);
  expect(detail.inventory.quantity).toBe(8);
  const inUse = await request.delete("/api/owner/categories/" + category.id);
  expect(inUse.status()).toBe(409);
  const removed = await request.delete("/api/owner/products/" + product.id);
  expect(removed.status()).toBe(200);
  expect((await removed.json()).deactivated).toBe(true);
  expect((await (await request.get("/api/owner/products/" + product.id)).json()).active).toBe(false);
});

test("CRUD returns stable not-found and dependency errors without SQL leakage", async ({ request }) => {
  await login(request);
  const missing = await request.patch("/api/owner/products/missing-product", { data: { name: "Missing" } });
  expect(missing.status()).toBe(404);
  const relation = await request.post("/api/owner/products", { data: { name: "Missing category", sku: "MISSING-" + suffix(), categoryId: "missing-category", price: 10000, quantity: 1 } });
  expect(relation.status()).toBe(409);
  expect(await relation.text()).not.toMatch(/Prisma|foreign key constraint|INSERT INTO|mysql:\/\//i);
  expect((await request.delete("/api/owner/categories/missing-category")).status()).toBe(404);
});

test("invalid numeric, email and boolean inputs are rejected before CRUD writes", async ({ request }) => {
  await login(request);
  for (const data of [{ quantity: true }, { quantity: -1 }, { quantity: 2147483648 }, { price: 0.001 }, { active: "yes" }]) {
    const response = await request.patch("/api/owner/products/missing-product", { data });
    expect(response.status()).toBe(400);
  }
  expect((await request.post("/api/owner/categories", { data: { name: "Invalid", sortOrder: true } })).status()).toBe(400);
  expect((await request.post("/api/owner/inventory/movements", { data: { productId: "missing", operation: "RESTOCK", quantity: true } })).status()).toBe(400);
  expect((await request.post("/api/customers", { data: { name: "Invalid", email: "broken@" } })).status()).toBe(400);
});

test("unused categories can be deleted, while customer and table deactivation preserves their records", async ({ request }) => {
  await login(request);
  const tag = suffix();
  const c = await (await request.post("/api/owner/categories", { data: { name: "Empty " + tag } })).json();
  expect((await request.patch("/api/owner/categories/" + c.id, { data: { name: "Renamed " + tag } })).status()).toBe(200);
  expect((await request.delete("/api/owner/categories/" + c.id)).status()).toBe(200);
  const customer = await request.post("/api/customers", { data: { name: "Customer " + tag, email: tag + "@patawi.local" } });
  expect(customer.status()).toBe(201);
  const customerId = (await customer.json()).id;
  expect((await request.patch("/api/customers/" + customerId, { data: { active: false } })).status()).toBe(200);
  expect((await (await request.get("/api/customers/" + customerId)).json()).active).toBe(false);
  const table = await request.post("/api/owner/tables", { data: { number: "API-" + tag, capacity: 2 } });
  expect(table.status()).toBe(201);
  const tableId = (await table.json()).id;
  expect((await request.patch("/api/owner/tables/" + tableId, { data: { active: false } })).status()).toBe(200);
});

test("browser writes from another origin are rejected and same-origin requests reach validation", async ({ request, baseURL }) => {
  await login(request);
  for (const origin of ["https://evil.example", "null"]) {
    expect((await request.post("/api/owner/users", { headers: { Origin: origin }, data: {} })).status()).toBe(403);
  }
  expect((await request.post("/api/owner/users", { headers: { Origin: new URL(baseURL).origin }, data: {} })).status()).toBe(400);
  expect((await request.post("/api/owner/users", { headers: { "Sec-Fetch-Site": "same-site" }, data: {} })).status()).toBe(403);
});

test("Cashiers cannot mutate Owner master data or inventory", async ({ request }) => {
  await login(request, "cashier");
  for (const path of ["/api/owner/categories", "/api/owner/products", "/api/owner/tables", "/api/owner/inventory/movements", "/api/owner/users"]) {
    expect((await request.post(path, { data: {} })).status()).toBe(403);
  }
  expect((await request.patch("/api/owner/products/unknown", { data: { active: false } })).status()).toBe(403);
});

test("weak account passwords return an actionable validation message and valid account creation succeeds", async ({ request }) => {
  await login(request);
  const tag = suffix();
  const profile = { name: "Postman Cashier", username: "pm-" + tag, email: tag + "@patawi.local", role: "KASIR", active: true };
  const weak = await request.post("/api/owner/users", { data: { ...profile, password: "weak123!" } });
  expect(weak.status()).toBe(400);
  expect((await weak.json()).error).toContain("12 karakter");
  const saved = await request.post("/api/owner/users", { data: { ...profile, password: "PostmanKasir!2026" } });
  expect(saved.status()).toBe(201);
  expect((await saved.json()).passwordHash).toBeUndefined();
  expect((await request.post("/api/owner/users", { data: { ...profile, password: "PostmanKasir!2026" } })).status()).toBe(409);
});
