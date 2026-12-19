import "server-only";

import { cache } from "react";

import { prisma } from "@/lib/database/prisma";
import { getSessionPayload } from "@/lib/auth/session";

export const verifySession = cache(async () => {
  const payload = await getSessionPayload();

  if (!payload) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      sessionVersion: true,
    },
  });

  if (!user || !user.active || user.sessionVersion !== payload.sessionVersion || user.role !== payload.role) {
    return null;
  }

  return user;
});
