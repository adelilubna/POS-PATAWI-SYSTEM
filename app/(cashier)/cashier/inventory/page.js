import { InventoryManager } from "@/components/inventory/inventory-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Ketersediaan Produk | PATAWI POS",
};

export default async function CashierInventoryPage() {
  await requireRole([USER_ROLES.CASHIER]);
  return <InventoryManager />;
}
