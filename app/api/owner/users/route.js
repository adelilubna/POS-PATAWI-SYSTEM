import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { accountErrorResponse } from "@/lib/api/account-response";
import { parseBooleanFilter, parsePagination, parseSearch } from "@/lib/validations/master-data";
import { createAccount, listAccounts } from "@/services/account-service";

export async function GET(request) {
  const auth = await authorizeApiRequest([USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    if (params.role && !["OWNER", "KASIR"].includes(params.role)) throw new TypeError("Filter role tidak valid.");
    return jsonSuccess(await listAccounts(auth.user, {
      ...parsePagination(params), search: parseSearch(params), role: params.role || undefined, active: parseBooleanFilter(params.active),
    }));
  } catch (error) { return accountErrorResponse(error); }
}
export async function POST(request) {
  const auth = await authorizeApiRequest([USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try { return jsonSuccess(await createAccount(auth.user, await request.json()), 201); }
  catch (error) { return accountErrorResponse(error); }
}
