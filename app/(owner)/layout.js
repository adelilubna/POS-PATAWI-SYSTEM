import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const instant = false;

const ownerNavigation = [{ href: "/owner/dashboard", label: "Dashboard" }];

export default async function OwnerLayout({ children }) {
  const user = await requireRole([USER_ROLES.OWNER]);

  return (
    <AppShell
      roleLabel="OWNER"
      navigation={ownerNavigation}
      title="PATAWI POS"
      userName={user.name}
    >
      {children}
    </AppShell>
  );
}
