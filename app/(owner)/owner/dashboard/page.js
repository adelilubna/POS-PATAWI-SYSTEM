import { OwnerDashboard } from "@/components/dashboard/owner-dashboard";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { parseDashboardDateRange } from "@/lib/validations/dashboard";
import { getOwnerDashboard } from "@/services/dashboard-service";

export const instant = false;

export const metadata = {
  title: "Dashboard Owner | PATAWI POS",
};

export default async function OwnerDashboardPage({ searchParams }) {
  const user = await requireRole([USER_ROLES.OWNER]);
  const params = await searchParams;
  const dateRange = parseDashboardDateRange(params);
  const data = await getOwnerDashboard(dateRange);

  return (
    <OwnerDashboard
      data={data}
      currentUserId={user.id}
      dateRange={dateRange}
      invalidDateRange={dateRange.invalid}
    />
  );
}
