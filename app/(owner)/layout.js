import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const instant = false;

const ownerNavigation = [
  { href: "/owner/dashboard", label: "Dashboard" },
  { href: "/owner/pos", label: "POS" },
  { href: "/owner/products", label: "Produk" },
  { href: "/owner/categories", label: "Kategori" },
  { href: "/owner/inventory", label: "Inventori" },
  { href: "/owner/customers", label: "Customer" },
  { href: "/owner/tables", label: "Meja" },
  { href: "/owner/history", label: "Riwayat" },
  { href: "/owner/cashiers", label: "Kasir" },
  { href: "/owner/reports", label: "Laporan" },
  { href: "/owner/settings", label: "Pengaturan" },
];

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
