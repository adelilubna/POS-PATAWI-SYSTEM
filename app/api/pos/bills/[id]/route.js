import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  cancelSavedBill,
  getSavedBill,
} from "@/services/pos-service";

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
    const bill = await getSavedBill({
      billId: id,
      cashierId:
        authorization.user.role === USER_ROLES.CASHIER
          ? authorization.user.id
          : undefined,
    });

    if (!bill) {
      return jsonError(new Error("Saved Bill tidak ditemukan."), 404);
    }

    return jsonSuccess(bill);
  } catch (error) {
    return jsonError(error, 400);
  }
}

export async function DELETE(_request, { params }) {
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
    await cancelSavedBill({
      billId: id,
      cashierId:
        authorization.user.role === USER_ROLES.CASHIER
          ? authorization.user.id
          : undefined,
    });

    return jsonSuccess({ success: true });
  } catch (error) {
    return jsonError(error, 400);
  }
}
