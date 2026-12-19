import { parseDecimal, parseInteger, parseOptionalString, parseRequiredString } from "@/lib/validations/master-data";

export function parsePosOrder(body) {
  if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
    throw new TypeError("Keranjang harus berisi 1–100 produk.");
  }
  const seen = new Set();
  const items = body.items.map((item) => {
    const productId = parseRequiredString(item?.productId, "Produk", 36);
    if (seen.has(productId)) throw new TypeError("Produk duplikat di keranjang.");
    seen.add(productId);
    const quantity = parseInteger(item.quantity, "Jumlah", { minimum: 1 });
    if (quantity > 1000) throw new TypeError("Maksimal 1000 item per produk.");
    return { productId, quantity, note: parseOptionalString(item.note, 1000) };
  });
  if (!["DINE_IN", "TAKE_AWAY"].includes(body.orderType)) throw new TypeError("Jenis order tidak valid.");
  let discount = null;
  if (body.discount) {
    if (!["PERCENTAGE", "FIXED"].includes(body.discount.type)) throw new TypeError("Jenis diskon tidak valid.");
    const value = parseDecimal(body.discount.value, "Diskon", { minimum: 0 });
    if (body.discount.type === "PERCENTAGE" && value > 100) throw new TypeError("Diskon maksimal 100%.");
    discount = { name: parseRequiredString(body.discount.name || "Diskon", "Nama diskon"), type: body.discount.type, value };
  }
  return {
    idempotencyKey: parseRequiredString(body.idempotencyKey, "Idempotency key", 64),
    customerId: parseOptionalString(body.customerId, 36) || "walk-in",
    customerName: parseOptionalString(body.customerName, 191),
    orderType: body.orderType,
    tableId: body.orderType === "DINE_IN" ? parseRequiredString(body.tableId, "Nomor meja", 36) : null,
    items, discount,
    savedBillId: parseOptionalString(body.savedBillId, 36),
    note: parseOptionalString(body.note, 1000),
  };
}
