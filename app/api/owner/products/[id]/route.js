import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseDecimal,
  parseInteger,
  parseOptionalString,
  parseRequiredString,
} from "@/lib/validations/master-data";
import {
  deleteProduct,
  getProduct,
  updateProduct,
} from "@/services/product-service";

export async function GET(_request, { params }) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const { id } = await params;
    const product = await getProduct(id);

    if (!product) {
      return jsonError(new Error("Produk tidak ditemukan."), 404);
    }

    return jsonSuccess(product);
  } catch (error) {
    return jsonError(error, 400);
  }
}

export async function PATCH(request, { params }) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const data = {
      actorId: authorization.user.id,
    };

    if (body.categoryId !== undefined) {
      data.categoryId = parseRequiredString(body.categoryId, "Kategori");
    }

    if (body.name !== undefined) {
      data.name = parseRequiredString(body.name, "Nama produk");
    }

    if (body.description !== undefined) {
      data.description = parseOptionalString(body.description, 1000);
    }

    if (body.sku !== undefined) {
      data.sku = parseRequiredString(body.sku, "SKU");
    }

    if (body.barcode !== undefined) {
      data.barcode = parseOptionalString(body.barcode, 191);
    }

    if (body.price !== undefined) {
      data.price = parseDecimal(body.price, "Harga jual", {
        minimum: 0,
      });
    }

    if (body.costPrice !== undefined) {
      data.costPrice = parseDecimal(body.costPrice, "Harga modal", {
        minimum: 0,
      });
    }

    if (body.trackStock !== undefined) {
      data.trackStock = parseBoolean(body.trackStock);
    }

    if (body.active !== undefined) {
      data.active = parseBoolean(body.active);
    }

    if (body.quantity !== undefined) {
      data.quantity = parseInteger(body.quantity, "Stok", {
        minimum: 0,
      });
    }

    if (body.lowStockThreshold !== undefined) {
      data.lowStockThreshold = parseInteger(
        body.lowStockThreshold,
        "Minimum stok",
        { minimum: 0 },
      );
    }

    if (body.imageUrl !== undefined) {
      data.imageUrl = parseOptionalString(body.imageUrl, 2048);
      data.imageAlt = parseOptionalString(body.imageAlt, 191);
    }

    const product = await updateProduct(id, data);
    return jsonSuccess(product);
  } catch (error) {
    return jsonError(error, 400);
  }
}

export async function DELETE(_request, { params }) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const { id } = await params;
    const result = await deleteProduct(id);
    return jsonSuccess(result);
  } catch (error) {
    return jsonError(error, 400);
  }
}
