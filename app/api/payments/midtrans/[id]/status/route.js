import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { syncQrisPayment } from "@/services/midtrans-service";

// POST because reconciliation can finalize a transaction and reduce its stock.
export async function POST(_request, { params }) {
  const auth = await authorizeApiRequest([USER_ROLES.CASHIER, USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try {
    const { id } = await params;
    return jsonSuccess(await syncQrisPayment({ transactionId: id, cashierId: auth.user.id }));
  } catch (error) {
    return jsonError(error, error.status === 503 ? 503 : 400);
  }
}
