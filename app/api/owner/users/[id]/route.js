import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { accountErrorResponse } from "@/lib/api/account-response";
import { parseRequiredString } from "@/lib/validations/master-data";
import { updateAccount } from "@/services/account-service";

export async function PATCH(request, { params }) {
  const auth = await authorizeApiRequest([USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try {
    const { id } = await params;
    return jsonSuccess(await updateAccount(auth.user, parseRequiredString(id, "Akun", 36), await request.json()));
  } catch (error) { return accountErrorResponse(error); }
}
