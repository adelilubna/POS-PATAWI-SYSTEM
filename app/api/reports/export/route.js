import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { createExcelXml } from "@/lib/exports/excel";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { getSalesReport } from "@/services/report-service";

export async function GET(request) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return new Response(
      JSON.stringify({ error: authorization.error }),
      {
        status: authorization.status,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }

  try {
    const searchParams = Object.fromEntries(
      request.nextUrl.searchParams.entries(),
    );
    const dateRange = parseDashboardDateRange(searchParams);
    const report = await getSalesReport(dateRange, "day");
    const xml = createExcelXml(report);

    return new Response(xml, {
      headers: {
        "Content-Type": "application/vnd.ms-excel",
        "Content-Disposition":
          `attachment; filename="patawi-sales-${dateRange.from}-${dateRange.to}.xls"`,
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : "Export laporan gagal.",
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }
}
