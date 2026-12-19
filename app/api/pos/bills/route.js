import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseOptionalString,
  parsePagination,
  parseRequiredString,
  parseInteger,
  parseDecimal,
} from "@/lib/validations/master-data";
import { savePosBill } from "@/services/pos-service";

export async function GET(request) {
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
    const searchParams = Object.fromEntries(
      request.nextUrl.searchParams.entries(),
    );
    const pagination = parsePagination(searchParams);
    const { listSavedBills } = await import("@/services/pos-service");

    return jsonSuccess(
      await listSavedBills({
        cashierId:
          authorization.user.role === USER_ROLES.CASHIER
            ? authorization.user.id
            : undefined,
        ...pagination,
      }),
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}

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
    const tableId =
      orderType === "DINE_IN"
        ? parseRequiredString(body.tableId, "Nomor meja", 36)
        : null;

    const bill = await savePosBill({
      billId:
        typeof body.billId === "string"
          ? body.billId
          : null,
      cashierId: authorization.user.id,
      customerId: body.customerId ?? "walk-in",
      customerName: parseOptionalString(body.customerName, 191),
      tableId,
      orderType,
      items,
      discount: parseDiscount(body.discount),
      allowAnyCashier:
        authorization.user.role === USER_ROLES.OWNER,
      note:
        typeof body.note === "string"
          ? body.note.trim().slice(0, 1000)
          : null,
    });

    return jsonSuccess(bill, 201);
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
    name: parseRequiredString(item.name, "Nama produk"),
    quantity: parseInteger(item.quantity, "Jumlah", {
      minimum: 1,
    }),
    price: parseDecimal(item.price, "Harga", {
      minimum: 0,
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
    amount: parseDecimal(discount.amount ?? 0, "Nominal diskon", {
      minimum: 0,
    }),
  };
}
