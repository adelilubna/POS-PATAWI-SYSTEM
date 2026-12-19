import "server-only";

import { prisma } from "@/lib/database/prisma";
import { verifyPassword } from "@/lib/auth/password";

const DUMMY_PASSWORD_HASH =
  "$2b$12$kqxSp4oAMSto83K17nlA8OMI6/YDI3yfv1M9NW.kjw0cyVej9QVQS";

export class AuthenticationError extends Error {
  constructor() {
    super("Email atau password salah.");
    this.name = "AuthenticationError";
  }
}

export async function authenticateWithEmail(email, password) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      active: true,
      sessionVersion: true,
    },
  });

  const passwordHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const passwordMatches = await verifyPassword(password, passwordHash);

  if (!user || !user.active || !passwordMatches) {
    throw new AuthenticationError();
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}
