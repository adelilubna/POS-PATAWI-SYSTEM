import { CashierDashboard } from "@/components/dashboard/cashier-dashboard";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { getCashierDashboard } from "@/services/dashboard-service";

export const instant = false;

export const metadata = {
  title: "Dashboard Kasir | PATAWI POS",
};

export default async function CashierDashboardPage({ searchParams }) {
  const user = await requireRole([USER_ROLES.CASHIER]);
  const params = await searchParams;
  const dateRange = parseDashboardDateRange(params);
  const data = await getCashierDashboard(user.id, dateRange);

  return (
    <CashierDashboard
      data={data}
      dateRange={dateRange}
      invalidDateRange={dateRange.invalid}
    />
  );
}
