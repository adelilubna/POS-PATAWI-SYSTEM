import { NextResponse } from "next/server";

import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth/session-token";
import { getRoleHomePath, USER_ROLES } from "@/lib/auth/roles";

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(
        new URL(getRoleHomePath(session.role), request.url),
      );
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/owner")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (session.role !== USER_ROLES.OWNER) {
      return NextResponse.redirect(
        new URL(getRoleHomePath(session.role), request.url),
      );
    }
  }

  if (pathname.startsWith("/cashier")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (session.role !== USER_ROLES.CASHIER) {
      return NextResponse.redirect(
        new URL(getRoleHomePath(session.role), request.url),
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/owner/:path*", "/cashier/:path*"],
};
