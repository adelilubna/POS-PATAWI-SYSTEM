import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseBooleanFilter,
  parseInteger,
  parsePagination,
  parseRequiredString,
  parseSearch,
} from "@/lib/validations/master-data";
import {
  createTable,
  listTables,
} from "@/services/table-service";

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
    const status = searchParams.status || undefined;

    if (
      status &&
      !["AVAILABLE", "OCCUPIED", "RESERVED"].includes(status)
    ) {
      throw new TypeError("Status meja tidak valid.");
    }

    return jsonSuccess(
      await listTables({
        search: parseSearch(searchParams),
        active: parseBooleanFilter(searchParams.active),
        status,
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
    const table = await createTable({
      number: parseRequiredString(body.number, "Nomor meja", 32),
      capacity: parseInteger(body.capacity, "Kapasitas", {
        minimum: 1,
      }),
      active: parseBoolean(body.active, true),
    });

    return jsonSuccess(table, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}
