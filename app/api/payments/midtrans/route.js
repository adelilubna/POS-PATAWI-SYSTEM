import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { parsePosOrder } from "@/lib/validations/pos";
import { createQrisPayment, listPendingQris } from "@/services/midtrans-service";

export async function GET() {
  const auth = await authorizeApiRequest([USER_ROLES.CASHIER, USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try { return jsonSuccess(await listPendingQris(auth.user.id)); }
  catch { return jsonError(new Error("Daftar pembayaran belum dapat dimuat."), 503); }
}

export async function POST(request) {
  const auth = await authorizeApiRequest([USER_ROLES.CASHIER, USER_ROLES.OWNER]);
  if (!auth.user) return jsonError(new Error(auth.error), auth.status);
  try {
    const result = await createQrisPayment({
      ...parsePosOrder(await request.json()),
      cashierId: auth.user.id, cashierName: auth.user.name,
      allowAnyCashier: auth.user.role === USER_ROLES.OWNER,
    });
    return jsonSuccess(result, 201);
  } catch (error) {
    return jsonError(error, error.status === 503 ? 503 : 400);
  }
}
