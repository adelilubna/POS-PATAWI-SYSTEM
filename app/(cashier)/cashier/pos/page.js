import { PosWorkspace } from "@/components/pos/pos-workspace";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const instant = false;

export const metadata = {
  title: "POS | PATAWI POS",
};

export default async function CashierPosPage() {
  await requireRole([USER_ROLES.CASHIER]);
  return <PosWorkspace />;
}
