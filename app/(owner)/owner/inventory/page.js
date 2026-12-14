import { InventoryManager } from "@/components/inventory/inventory-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Inventori | PATAWI POS",
};

export default async function OwnerInventoryPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <InventoryManager canMutate />;
}
