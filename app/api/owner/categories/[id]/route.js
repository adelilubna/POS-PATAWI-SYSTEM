import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseOptionalString,
  parseRequiredString,
} from "@/lib/validations/master-data";
import {
  deleteCategory,
  updateCategory,
} from "@/services/category-service";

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
    const data = {};

    if (body.name !== undefined) {
      data.name = parseRequiredString(body.name, "Nama kategori");
    }

    if (body.description !== undefined) {
      data.description = parseOptionalString(body.description, 1000);
    }

    if (body.sortOrder !== undefined) {
      const parsed = Number(body.sortOrder);

      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new TypeError("Urutan harus berupa bilangan bulat.");
      }

      data.sortOrder = parsed;
    }

    if (body.active !== undefined) {
      data.active = parseBoolean(body.active);
    }

    const category = await updateCategory(id, data);
    return jsonSuccess(category);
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
    await deleteCategory(id);
    return jsonSuccess({ success: true });
  } catch (error) {
    const status = error.message.includes("digunakan") ? 409 : 400;
    return jsonError(error, status);
  }
}
