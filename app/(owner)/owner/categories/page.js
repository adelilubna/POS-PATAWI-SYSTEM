import { CategoryManager } from "@/components/products/category-manager";
import { requireRole } from "@/lib/auth/authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export const metadata = {
  title: "Kategori | PATAWI POS",
};

export default async function OwnerCategoriesPage() {
  await requireRole([USER_ROLES.OWNER]);
  return <CategoryManager />;
}
