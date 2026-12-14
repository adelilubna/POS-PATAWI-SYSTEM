import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseBooleanFilter,
  parseDecimal,
  parseInteger,
  parseOptionalString,
  parsePagination,
  parseRequiredString,
  parseSearch,
} from "@/lib/validations/master-data";
import {
  createProduct,
  listProducts,
} from "@/services/product-service";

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

    const result = await listProducts({
      search: parseSearch(searchParams),
      active: parseBooleanFilter(searchParams.active),
      categoryId: searchParams.categoryId || undefined,
      ...pagination,
    });

    return jsonSuccess(result);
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
    const product = await createProduct({
      categoryId: parseRequiredString(body.categoryId, "Kategori"),
      name: parseRequiredString(body.name, "Nama produk"),
      description: parseOptionalString(body.description, 1000),
      sku: parseRequiredString(body.sku, "SKU"),
      barcode: parseOptionalString(body.barcode, 191),
      price: parseDecimal(body.price, "Harga jual", {
        minimum: 0,
      }),
      costPrice: parseDecimal(body.costPrice ?? 0, "Harga modal", {
        minimum: 0,
      }),
      trackStock: parseBoolean(body.trackStock, true),
      active: parseBoolean(body.active, true),
      quantity: parseInteger(body.quantity ?? 0, "Stok", {
        minimum: 0,
      }),
      lowStockThreshold: parseInteger(
        body.lowStockThreshold ?? 0,
        "Minimum stok",
        { minimum: 0 },
      ),
      imageUrl: parseOptionalString(body.imageUrl, 2048),
      imageAlt: parseOptionalString(body.imageAlt, 191),
      actorId: authorization.user.id,
    });

    return jsonSuccess(product, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}
