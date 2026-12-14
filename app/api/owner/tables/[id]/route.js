import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseInteger,
  parseRequiredString,
} from "@/lib/validations/master-data";
import { updateTable } from "@/services/table-service";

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

    if (body.number !== undefined) {
      data.number = parseRequiredString(body.number, "Nomor meja", 32);
    }

    if (body.capacity !== undefined) {
      data.capacity = parseInteger(body.capacity, "Kapasitas", {
        minimum: 1,
      });
    }

    if (body.active !== undefined) {
      data.active = parseBoolean(body.active);
    }

    const table = await updateTable(id, data);
    return jsonSuccess(table);
  } catch (error) {
    return jsonError(error, 400);
  }
}
