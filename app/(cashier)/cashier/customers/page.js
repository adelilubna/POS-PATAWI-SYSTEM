import { CustomerManager } from "@/components/customers/customer-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Customer | PATAWI POS",
};

export default async function CashierCustomersPage() {
  await requireRole([USER_ROLES.CASHIER]);
  return <CustomerManager />;
}
