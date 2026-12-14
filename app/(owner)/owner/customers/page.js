import { CustomerManager } from "@/components/customers/customer-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Customer | PATAWI POS",
};

export default async function OwnerCustomersPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <CustomerManager canEdit />;
}
