import "server-only";
import { prisma } from "@/lib/database/prisma";
import { withTransactionRetry } from "@/lib/database/transaction";
import { hashPassword } from "@/lib/auth/password";
import { parseAccountProfile, parseCreateAccount, validateAccountPassword } from "@/lib/validations/accounts";

const publicFields = {
  id: true, name: true, username: true, email: true, role: true,
  active: true, createdAt: true, updatedAt: true,
};
export class AccountError extends Error {
  constructor(message, status = 400) { super(message); this.name = "AccountError"; this.status = status; }
}
function requireOwner(actor) {
  if (!actor || actor.role !== "OWNER" || !actor.active) throw new AccountError("Hanya Owner aktif yang dapat mengelola akun.", 403);
}
async function mutate(actor, work) {
  requireOwner(actor);
  try {
    return await withTransactionRetry(() => prisma.$transaction(async (tx) => {
      // Serializing account changes also prevents concurrent Owner demotions.
      const owners = await tx.$queryRaw`SELECT id FROM User WHERE role = 'OWNER' AND active = true ORDER BY id FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: actor.id }, select: { id: true, active: true, role: true, sessionVersion: true } });
      requireOwner(current);
      if (current.sessionVersion !== actor.sessionVersion) throw new AccountError("Sesi telah berubah. Silakan login kembali.", 401);
      return work(tx, owners);
    }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 10000 }));
  } catch (error) {
    if (error.code === "P2002") throw new AccountError("Email atau username sudah digunakan.", 409);
    if (error.code === "P2025") throw new AccountError("Akun tidak ditemukan.", 404);
    throw error;
  }
}
export async function listAccounts(actor, { search = "", role, active, page = 1, pageSize = 10, skip = 0 } = {}) {
  requireOwner(actor);
  const where = {
    ...(search ? { OR: ["name", "username", "email"].map((key) => ({ [key]: { contains: search } })) } : {}),
    ...(role ? { role } : {}), ...(active === undefined ? {} : { active }),
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, select: publicFields, orderBy: [{ active: "desc" }, { createdAt: "desc" }, { id: "asc" }], skip, take: pageSize }),
    prisma.user.count({ where }),
  ]);
  return { users, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}
export async function createAccount(actor, input) {
  requireOwner(actor);
  const { password, ...data } = parseCreateAccount(input);
  const passwordHash = await hashPassword(password);
  return mutate(actor, (tx) => tx.user.create({ data: { ...data, passwordHash }, select: publicFields }));
}
export async function updateAccount(actor, id, input) {
  requireOwner(actor);
  const data = parseAccountProfile(input, { partial: true });
  return mutate(actor, async (tx, owners) => {
    const target = await tx.user.findUnique({ where: { id }, select: { ...publicFields, sessionVersion: true } });
    if (!target) throw new AccountError("Akun tidak ditemukan.", 404);
    const role = data.role ?? target.role;
    const active = data.active ?? target.active;
    if (id === actor.id && (!active || role !== "OWNER")) throw new AccountError("Akun Owner yang sedang digunakan tidak dapat dinonaktifkan atau diturunkan rolenya.");
    if (target.role === "OWNER" && target.active && (!active || role !== "OWNER") && owners.length <= 1) {
      throw new AccountError("Minimal satu Owner harus tetap aktif.", 409);
    }
    const revoke = (data.email !== undefined && data.email !== target.email) || role !== target.role || active !== target.active;
    const user = await tx.user.update({
      where: { id }, data: { ...data, ...(revoke ? { sessionVersion: { increment: 1 } } : {}) }, select: publicFields,
    });
    return { ...user, requiresLogin: id === actor.id && revoke };
  });
}
export async function resetAccountPassword(actor, id, password) {
  requireOwner(actor);
  validateAccountPassword(password);
  const passwordHash = await hashPassword(password);
  return mutate(actor, async (tx) => {
    const user = await tx.user.findUnique({ where: { id }, select: { id: true } });
    if (!user) throw new AccountError("Akun tidak ditemukan.", 404);
    await tx.user.update({ where: { id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    return { id, success: true, requiresLogin: id === actor.id };
  });
}
