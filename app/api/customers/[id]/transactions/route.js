import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { parsePagination } from "@/lib/validations/master-data";
import { getCustomerTransactions } from "@/services/customer-service";

export async function GET(request, { params }) {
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
    const searchParams = Object.fromEntries(
      request.nextUrl.searchParams.entries(),
    );
    const pagination = parsePagination(searchParams);

    const result = await getCustomerTransactions({
      customerId: id,
      cashierId:
        authorization.user.role === USER_ROLES.CASHIER
          ? authorization.user.id
          : undefined,
      ...pagination,
    });

    return jsonSuccess(result);
  } catch (error) {
    return jsonError(error, 400);
  }
}
