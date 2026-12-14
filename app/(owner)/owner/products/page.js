import { ProductManager } from "@/components/products/product-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Produk | PATAWI POS",
};

export default async function OwnerProductsPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <ProductManager />;
}
