import { NextResponse } from "next/server";

import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";

export async function GET() {
  const authorization = await authorizeApiRequest([USER_ROLES.CASHIER]);

  if (!authorization.user) {
    return NextResponse.json(
      { error: authorization.error },
      { status: authorization.status },
    );
  }

  return NextResponse.json({
    user: {
      id: authorization.user.id,
      name: authorization.user.name,
      email: authorization.user.email,
      role: authorization.user.role,
    },
  });
}
