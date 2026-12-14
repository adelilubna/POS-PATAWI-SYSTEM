import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { getTransactionDetail } from "@/services/transaction-service";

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
    const transaction = await getTransactionDetail({
      transactionId: id,
      cashierId:
        authorization.user.role === USER_ROLES.CASHIER
          ? authorization.user.id
          : undefined,
    });

    if (!transaction) {
      return jsonError(
        new Error("Transaksi tidak ditemukan."),
        404,
      );
    }

    return jsonSuccess(transaction);
  } catch (error) {
    return jsonError(error, 400);
  }
}
