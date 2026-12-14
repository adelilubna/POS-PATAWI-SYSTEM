import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  parsePagination,
  parseSearch,
} from "@/lib/validations/master-data";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { listTransactions } from "@/services/transaction-service";

export async function GET(request) {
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
    const searchParams = Object.fromEntries(
      request.nextUrl.searchParams.entries(),
    );
    const pagination = parsePagination(searchParams);
    const hasDateFilter =
      Boolean(searchParams.from) || Boolean(searchParams.to);
    const dateRange = hasDateFilter
      ? parseDashboardDateRange(searchParams)
      : null;
    const paymentMethod = searchParams.paymentMethod || undefined;
    const orderType = searchParams.orderType || undefined;
    const status = searchParams.status || undefined;

    if (
      paymentMethod &&
      !["CASH", "TRANSFER", "QRIS"].includes(paymentMethod)
    ) {
      throw new TypeError("Metode pembayaran tidak valid.");
    }

    if (
      orderType &&
      !["DINE_IN", "TAKE_AWAY"].includes(orderType)
    ) {
      throw new TypeError("Jenis order tidak valid.");
    }

    if (
      status &&
      !["PAID", "VOIDED"].includes(status)
    ) {
      throw new TypeError("Status transaksi tidak valid.");
    }

    return jsonSuccess(
      await listTransactions({
        search: parseSearch(searchParams),
        from: dateRange?.start,
        to: dateRange?.endExclusive,
        paymentMethod,
        orderType,
        status,
        cashierId:
          authorization.user.role === USER_ROLES.CASHIER
            ? authorization.user.id
            : undefined,
        ...pagination,
      }),
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}
