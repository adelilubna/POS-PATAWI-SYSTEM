import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBoolean,
  parseBooleanFilter,
  parsePagination,
  parseRequiredString,
  parseOptionalString,
  parseSearch,
} from "@/lib/validations/master-data";
import {
  createCategory,
  listCategories,
} from "@/services/category-service";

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

    const result = await listCategories({
      search: parseSearch(searchParams),
      active: parseBooleanFilter(searchParams.active),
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
    const category = await createCategory({
      name: parseRequiredString(body.name, "Nama kategori"),
      description: parseOptionalString(body.description, 1000),
      sortOrder: parseInteger(body.sortOrder ?? 0, "Urutan"),
      active: parseBoolean(body.active, true),
    });

    return jsonSuccess(category, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}

function parseInteger(value, fieldName) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new TypeError(`${fieldName} harus berupa bilangan bulat.`);
  }

  return parsed;
}
