import { SalesReport } from "@/components/reports/sales-report";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { getSalesReport } from "@/services/report-service";

export const instant = false;

export const metadata = {
  title: "Laporan Penjualan | PATAWI POS",
};

export default async function OwnerReportsPage({ searchParams }) {
  await requireRole([USER_ROLES.OWNER]);
  const params = await searchParams;
  const dateRange = parseDashboardDateRange(params);
  const groupBy = ["day", "week", "month"].includes(params.groupBy)
    ? params.groupBy
    : "day";
  const data = await getSalesReport(dateRange, groupBy);

  return (
    <SalesReport
      data={data}
      dateRange={dateRange}
      groupBy={groupBy}
    />
  );
}
