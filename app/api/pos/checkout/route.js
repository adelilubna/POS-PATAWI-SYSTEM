import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { parseDecimal } from "@/lib/validations/master-data";
import { parsePosOrder } from "@/lib/validations/pos";
import { checkoutPos } from "@/services/pos-service";

export async function POST(request) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER, USER_ROLES.CASHIER]);
  if (!authorization.user) return jsonError(new Error(authorization.error), authorization.status);
  try {
    const body = await request.json();
    if (body.paymentMethod !== "CASH") throw new TypeError("QRIS harus dibayar melalui Midtrans.");
    const transaction = await checkoutPos({
      ...parsePosOrder(body),
      cashierId: authorization.user.id,
      cashierName: authorization.user.name,
      allowAnyCashier: authorization.user.role === USER_ROLES.OWNER,
      paymentMethod: "CASH",
      paymentConfirmed: true,
      paidAmount: parseDecimal(body.paidAmount, "Jumlah dibayar", { minimum: 0 }),
    });
    return jsonSuccess(transaction, 201);
  } catch (error) {
    return jsonError(error, 400);
  }
}
