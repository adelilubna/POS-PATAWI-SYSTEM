import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import bcrypt from "bcryptjs";
import { parseAccountProfile, parseCreateAccount, validateAccountPassword } from "../../lib/validations/accounts.js";

const prisma = {};
mock.module("../../lib/database/prisma.js", { namedExports: { prisma } });
const { createAccount, updateAccount, resetAccountPassword, listAccounts } = await import("../../services/account-service.js");
let users, actor, selects, transactions;
function select(user, fields) {
  if (!user) return null;
  if (!fields) return structuredClone(user);
  return Object.fromEntries(Object.keys(fields).filter((key) => fields[key]).map((key) => [key, user[key]]));
}
beforeEach(() => {
  actor = { id: "owner", role: "OWNER", active: true, sessionVersion: 0 };
  users = [
    { ...actor, name: "Owner", username: "owner", email: "owner@patawi.local", passwordHash: "owner-secret", createdAt: new Date(), updatedAt: new Date() },
    { id: "cashier", name: "Kasir", username: "kasir", email: "kasir@patawi.local", role: "KASIR", active: true, sessionVersion: 0, passwordHash: "old-secret" },
  ];
  selects = []; transactions = 0;
  Object.assign(prisma, {
    $transaction: async (work) => { transactions++; return work(prisma); },
    $queryRaw: async () => users.filter((user) => user.active && user.role === "OWNER").map(({ id }) => ({ id })),
    user: {
      findUnique: async ({ where, select: fields }) => select(users.find((user) => user.id === where.id), fields),
      create: async ({ data, select: fields }) => {
        if (users.some((user) => user.username === data.username || user.email === data.email)) throw Object.assign(new Error("Duplicate"), { code: "P2002" });
        const user = { id: "new-user", sessionVersion: 0, createdAt: new Date(), updatedAt: new Date(), ...data };
        users.push(user); selects.push(fields); return select(user, fields);
      },
      update: async ({ where, data, select: fields }) => {
        const user = users.find((entry) => entry.id === where.id);
        if (data.sessionVersion) user.sessionVersion += data.sessionVersion.increment;
        Object.assign(user, Object.fromEntries(Object.entries(data).filter(([key]) => key !== "sessionVersion")));
        selects.push(fields); return select(user, fields);
      },
      findMany: async ({ select: fields, where }) => { selects.push(fields); return users.filter((user) => (!where.role || user.role === where.role) && (where.active === undefined || user.active === where.active)).map((user) => select(user, fields)); },
      count: async ({ where }) => users.filter((user) => (!where.role || user.role === where.role) && (where.active === undefined || user.active === where.active)).length,
    },
  });
});
const newAccount = () => ({ name: "New Cashier", username: "New.Cashier", email: "NEW@PATAWI.LOCAL", password: "NewAccountStrong!2026", role: "KASIR", active: true });

test("account input normalizes login identifiers and rejects hidden fields", () => {
  const input = parseCreateAccount(newAccount());
  assert.equal(input.username, "new.cashier");
  assert.equal(input.email, "new@patawi.local");
  for (const value of [{ ...newAccount(), passwordHash: "injected" }, { ...newAccount(), role: "ADMIN" }, { ...newAccount(), email: "bad" }, { ...newAccount(), active: "false" }]) {
    assert.throws(() => parseCreateAccount(value));
  }
  for (const value of [{ sessionVersion: 10 }, { active: null }, { role: null }, {}]) assert.throws(() => parseAccountProfile(value, { partial: true }));
});
test("password policy rejects weak and oversized input", () => {
  for (const password of ["123456789012", "weak", "lowercaseonly!2026", "UPPERCASEONLY!2026", "StrongPassword2026", "Aa1!" + "x".repeat(73), null]) {
    assert.throws(() => validateAccountPassword(password));
  }
  assert.equal(validateAccountPassword("NewAccountStrong!2026"), "NewAccountStrong!2026");
});
test("only an active Owner can create, edit, reset or list accounts", async () => {
  const cashier = { id: "cashier", role: "KASIR", active: true, sessionVersion: 0 };
  for (const work of [
    () => createAccount(cashier, newAccount()), () => updateAccount(cashier, "cashier", { role: "OWNER" }),
    () => resetAccountPassword(cashier, "owner", "NewPasswordStrong!2026"), () => listAccounts(cashier),
  ]) await assert.rejects(work(), { status: 403 });
  assert.equal(transactions, 0);
});
test("new accounts store a real hash and never return password/hash/session fields", async () => {
  const result = await createAccount(actor, newAccount());
  const stored = users.find((user) => user.id === result.id);
  assert.equal(await bcrypt.compare("NewAccountStrong!2026", stored.passwordHash), true);
  assert.notEqual(stored.passwordHash, "NewAccountStrong!2026");
  assert.equal(result.passwordHash, undefined);
  assert.equal(result.password, undefined);
  assert.equal(result.sessionVersion, undefined);
  assert.equal(selects.at(-1).passwordHash, undefined);
});
test("duplicate login identifiers do not overwrite existing accounts", async () => {
  await assert.rejects(createAccount(actor, { ...newAccount(), username: "kasir" }), { status: 409 });
  assert.equal(users[1].passwordHash, "old-secret");
});
test("an Owner cannot deactivate or demote their current account", async () => {
  await assert.rejects(updateAccount(actor, "owner", { active: false }), /sedang digunakan/);
  await assert.rejects(updateAccount(actor, "owner", { role: "KASIR" }), /sedang digunakan/);
  assert.equal(users[0].active, true);
  assert.equal(users[0].role, "OWNER");
});
test("deactivation and reactivation invalidate old sessions without deleting the user", async () => {
  await updateAccount(actor, "cashier", { active: false });
  assert.equal(users[1].sessionVersion, 1);
  assert.equal(users[1].active, false);
  await updateAccount(actor, "cashier", { active: true });
  assert.equal(users[1].sessionVersion, 2);
  assert.equal(users.length, 2);
});
test("role changes and email changes revoke sessions, while a name edit preserves them", async () => {
  await updateAccount(actor, "cashier", { name: "Updated" });
  assert.equal(users[1].sessionVersion, 0);
  await updateAccount(actor, "cashier", { role: "OWNER" });
  assert.equal(users[1].sessionVersion, 1);
  await updateAccount(actor, "cashier", { email: "updated@patawi.local" });
  assert.equal(users[1].sessionVersion, 2);
});
test("password reset hashes the replacement and invalidates prior sessions", async () => {
  const result = await resetAccountPassword(actor, "cashier", "ResetAccountStrong!2026");
  assert.equal(await bcrypt.compare("ResetAccountStrong!2026", users[1].passwordHash), true);
  assert.equal(users[1].sessionVersion, 1);
  assert.deepEqual(result, { id: "cashier", success: true, requiresLogin: false });
});
test("a stale authorized request is rechecked before changing another account", async () => {
  users[0].sessionVersion = 1;
  await assert.rejects(updateAccount(actor, "cashier", { active: false }), { status: 401 });
  assert.equal(users[1].active, true);
});
test("listing accounts uses a public projection and status/role filters", async () => {
  const result = await listAccounts(actor, { role: "KASIR", active: true });
  assert.equal(result.users.length, 1);
  assert.equal(result.users[0].id, "cashier");
  assert.equal(result.users[0].passwordHash, undefined);
  assert.equal(result.users[0].sessionVersion, undefined);
  assert.equal(result.pagination.total, 1);
});
