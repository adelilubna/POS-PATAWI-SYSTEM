import { TableManager } from "@/components/tables/table-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Meja | PATAWI POS",
};

export default async function OwnerTablesPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <TableManager />;
}
