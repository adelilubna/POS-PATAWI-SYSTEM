import { parseRequiredString } from "@/lib/validations/master-data";

function objectInput(input, allowed) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Data akun tidak valid.");
  if (Object.keys(input).some((key) => !allowed.includes(key))) throw new TypeError("Kolom akun tidak diizinkan.");
}
export function validateAccountPassword(value) {
  if (typeof value !== "string" || value.length < 12 || new TextEncoder().encode(value).length > 72 ||
      !/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    throw new TypeError("Password minimal 12 karakter, mengandung huruf besar/kecil, angka, simbol, dan maksimal 72 byte.");
  }
  return value;
}
export function parseAccountProfile(input, { partial = false } = {}) {
  objectInput(input, ["name", "username", "email", "role", "active"]);
  const data = {};
  if (!partial || input.name !== undefined) data.name = parseRequiredString(input.name, "Nama");
  if (!partial || input.username !== undefined) {
    const username = parseRequiredString(input.username, "Username", 32).toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) throw new TypeError("Username 3-32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.");
    data.username = username;
  }
  if (!partial || input.email !== undefined) {
    const email = parseRequiredString(input.email, "Email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TypeError("Email tidak valid.");
    data.email = email;
  }
  if (!partial || input.role !== undefined) {
    const role = input.role === undefined ? "KASIR" : input.role;
    if (!["OWNER", "KASIR"].includes(role)) throw new TypeError("Role harus Owner atau Kasir.");
    data.role = role;
  }
  if (!partial || input.active !== undefined) {
    const active = input.active === undefined ? true : input.active;
    if (typeof active !== "boolean") throw new TypeError("Status akun tidak valid.");
    data.active = active;
  }
  if (partial && Object.keys(data).length === 0) throw new TypeError("Tidak ada perubahan akun.");
  return data;
}
export function parseCreateAccount(input) {
  objectInput(input, ["name", "username", "email", "role", "active", "password"]);
  const { password, ...profile } = input;
  return { ...parseAccountProfile(profile), password: validateAccountPassword(password) };
}
export function parsePasswordReset(input) {
  objectInput(input, ["password"]);
  return validateAccountPassword(input.password);
}
