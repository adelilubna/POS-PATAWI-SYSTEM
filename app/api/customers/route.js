import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseBooleanFilter,
  parseOptionalString,
  parseOptionalEmail,
  parsePagination,
  parseRequiredString,
  parseSearch,
} from "@/lib/validations/master-data";
import {
  createCustomer,
  listCustomers,
} from "@/services/customer-service";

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

    return jsonSuccess(
      await listCustomers({
        search: parseSearch(searchParams),
        active: parseBooleanFilter(searchParams.active),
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
    const customer = await createCustomer({
      name: parseRequiredString(body.name, "Nama customer"),
      phone: parseOptionalString(body.phone, 32),
      email: parseOptionalEmail(body.email),
      address: parseOptionalString(body.address, 1000),
      active: parseBoolean(body.active, true),
    });

    return jsonSuccess(customer, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}
