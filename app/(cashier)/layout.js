import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const instant = false;

const cashierNavigation = [
  { href: "/cashier/dashboard", label: "Dashboard" },
  { href: "/cashier/pos", label: "POS" },
  { href: "/cashier/inventory", label: "Ketersediaan" },
  { href: "/cashier/customers", label: "Customer" },
  { href: "/cashier/history", label: "Riwayat" },
];

export default async function CashierLayout({ children }) {
  const user = await requireRole([USER_ROLES.CASHIER]);

  return (
    <AppShell
      roleLabel="KASIR"
      navigation={cashierNavigation}
      title="PATAWI POS"
      userName={user.name}
    >
      {children}
    </AppShell>
  );
}
