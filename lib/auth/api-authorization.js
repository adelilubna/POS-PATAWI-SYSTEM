import "server-only";

import { verifySession } from "@/lib/auth/dal";
import { isAllowedRole } from "@/lib/auth/roles";

export async function authorizeApiRequest(allowedRoles) {
  const user = await verifySession();

  if (!user) {
    return {
      user: null,
      status: 401,
      error: "Sesi tidak valid atau sudah berakhir.",
    };
  }

  if (!isAllowedRole(user.role, allowedRoles)) {
    return {
      user: null,
      status: 403,
      error: "Anda tidak memiliki akses untuk endpoint ini.",
    };
  }

  return {
    user,
    status: 200,
    error: null,
  };
}
