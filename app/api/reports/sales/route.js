import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { getSalesReport } from "@/services/report-service";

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
    const dateRange = parseDashboardDateRange(searchParams);
    const groupBy = ["day", "week", "month"].includes(
      searchParams.groupBy,
    )
      ? searchParams.groupBy
      : "day";

    return jsonSuccess(
      await getSalesReport(dateRange, groupBy),
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}
