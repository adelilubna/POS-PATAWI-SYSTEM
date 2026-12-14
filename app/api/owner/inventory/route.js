import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parseBooleanFilter,
  parsePagination,
  parseSearch,
} from "@/lib/validations/master-data";
import { listInventory } from "@/services/inventory-service";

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

    return jsonSuccess(
      await listInventory({
        search: parseSearch(searchParams),
        lowStockOnly:
          parseBooleanFilter(searchParams.lowStockOnly) ?? false,
        ...pagination,
      }),
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}
