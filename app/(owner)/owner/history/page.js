import { TransactionHistory } from "@/components/transactions/transaction-history";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const instant = false;

export const metadata = {
  title: "Riwayat Transaksi | PATAWI POS",
};

export default async function OwnerHistoryPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <TransactionHistory />;
}
