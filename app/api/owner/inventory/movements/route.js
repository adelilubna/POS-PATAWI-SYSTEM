import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parsePagination,
  parseInteger,
  parseRequiredString,
  parseSearch,
} from "@/lib/validations/master-data";
import {
  listInventoryMovements,
  recordInventoryMovement,
} from "@/services/inventory-service";

const movementTypes = new Set([
  "RESTOCK",
  "SALE",
  "ADJUSTMENT",
  "RETURN",
  "VOID_REVERSAL",
]);

export async function GET(request) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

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
    const type = searchParams.type || undefined;

    if (type && !movementTypes.has(type)) {
      throw new TypeError("Jenis pergerakan stok tidak valid.");
    }

    return jsonSuccess(
      await listInventoryMovements({
        search: parseSearch(searchParams),
        type,
        ...pagination,
      }),
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}

export async function POST(request) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const body = await request.json();
    const operation = String(body.operation ?? "").toUpperCase();
    const quantity = parseInteger(body.quantity, "Jumlah stok");

    if (!["RESTOCK", "RETURN", "ADJUSTMENT"].includes(operation)) {
      throw new TypeError("Operasi stok tidak valid.");
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      (operation !== "ADJUSTMENT" && quantity <= 0)
    ) {
      throw new TypeError(
        "Jumlah stok harus berupa bilangan bulat yang valid.",
      );
    }

    const result = await recordInventoryMovement({
      productId: parseRequiredString(body.productId, "Produk"),
      actorId: authorization.user.id,
      operation,
      quantity,
      reason:
        typeof body.reason === "string"
          ? body.reason.trim().slice(0, 191)
          : null,
    });

    return jsonSuccess(result, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}
