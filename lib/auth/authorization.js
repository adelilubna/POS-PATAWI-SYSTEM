import "server-only";

import { redirect } from "next/navigation";

import { verifySession } from "@/lib/auth/dal";
import { getRoleHomePath, isAllowedRole } from "@/lib/auth/roles";

export async function requireRole(allowedRoles) {
  const user = await verifySession();

  if (!user) {
    redirect("/login");
  }

  if (!isAllowedRole(user.role, allowedRoles)) {
    redirect(getRoleHomePath(user.role));
  }

  return user;
}
