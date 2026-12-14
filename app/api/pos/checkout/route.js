import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseDecimal,
  parseInteger,
  parseRequiredString,
} from "@/lib/validations/master-data";
import { checkoutPos } from "@/services/pos-service";

export async function POST(request) {
  const authorization = await authorizeApiRequest([
    USER_ROLES.OWNER,
    USER_ROLES.CASHIER,
  ]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const body = await request.json();
    const items = validateItems(body.items);
    const orderType = validateOrderType(body.orderType);
    const paymentMethod = validatePaymentMethod(body.paymentMethod);
    const idempotencyKey = parseRequiredString(
      body.idempotencyKey,
      "Idempotency key",
      64,
    );
    const paymentConfirmed = validatePaymentConfirmation(
      paymentMethod,
      body.paymentConfirmed,
    );
    const tableId =
      orderType === "DINE_IN"
        ? parseRequiredString(body.tableId, "Nomor meja", 36)
        : null;

    const transaction = await checkoutPos({
      cashierId: authorization.user.id,
      cashierName: authorization.user.name,
      customerId: body.customerId ?? "walk-in",
      tableId,
      orderType,
      items,
      discount: parseDiscount(body.discount),
      paymentMethod,
      paymentConfirmed,
      paymentReference:
        typeof body.paymentReference === "string"
          ? body.paymentReference.trim().slice(0, 191)
          : null,
      paidAmount: parseDecimal(body.paidAmount, "Jumlah dibayar", {
        minimum: 0,
      }),
      idempotencyKey,
      savedBillId:
        typeof body.savedBillId === "string"
          ? body.savedBillId
          : null,
      allowAnyCashier:
        authorization.user.role === USER_ROLES.OWNER,
      note:
        typeof body.note === "string"
          ? body.note.trim().slice(0, 1000)
          : null,
    });

    return jsonSuccess(transaction, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new TypeError("Cart tidak boleh kosong.");
  }

  return items.map((item) => ({
    productId: parseRequiredString(item.productId, "Produk"),
    quantity: parseInteger(item.quantity, "Jumlah", {
      minimum: 1,
    }),
    note:
      typeof item.note === "string"
        ? item.note.trim().slice(0, 1000)
        : null,
  }));
}

function validateOrderType(value) {
  if (value !== "DINE_IN" && value !== "TAKE_AWAY") {
    throw new TypeError("Jenis order tidak valid.");
  }

  return value;
}

function validatePaymentMethod(value) {
  if (!["CASH", "TRANSFER", "QRIS"].includes(value)) {
    throw new TypeError("Metode pembayaran tidak valid.");
  }

  return value;
}

function validatePaymentConfirmation(method, confirmed) {
  if (method === "CASH") {
    return true;
  }

  if (confirmed !== true) {
    throw new TypeError(
      "Transfer dan QRIS wajib dikonfirmasi sebelum pembayaran.",
    );
  }

  return true;
}

function parseDiscount(discount) {
  if (!discount) {
    return null;
  }

  if (
    discount.type !== "PERCENTAGE" &&
    discount.type !== "FIXED"
  ) {
    throw new TypeError("Jenis diskon tidak valid.");
  }

  return {
    name: parseRequiredString(discount.name ?? "Diskon", "Nama diskon"),
    type: discount.type,
    value: parseDecimal(discount.value, "Nilai diskon", {
      minimum: 0,
    }),
    maxAmount:
      discount.maxAmount === undefined
        ? undefined
        : parseDecimal(discount.maxAmount, "Batas diskon", {
            minimum: 0,
          }),
  };
}
