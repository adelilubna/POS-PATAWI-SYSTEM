import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseOptionalString,
  parseOptionalEmail,
  parseRequiredString,
} from "@/lib/validations/master-data";
import {
  getCustomer,
  updateCustomer,
} from "@/services/customer-service";

export async function GET(_request, { params }) {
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
    const { id } = await params;
    const customer = await getCustomer(id);

    if (!customer) {
      return jsonError(new Error("Customer tidak ditemukan."), 404);
    }

    return jsonSuccess(customer);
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
    const data = {};

    if (body.name !== undefined) {
      data.name = parseRequiredString(body.name, "Nama customer");
    }

    if (body.phone !== undefined) {
      data.phone = parseOptionalString(body.phone, 32);
    }

    if (body.email !== undefined) {
      data.email = parseOptionalEmail(body.email);
    }

    if (body.address !== undefined) {
      data.address = parseOptionalString(body.address, 1000);
    }

    if (body.active !== undefined) {
      data.active = parseBoolean(body.active);
    }

    const customer = await updateCustomer(id, data);
    return jsonSuccess(customer);
  } catch (error) {
    return jsonError(error, 400);
  }
}
