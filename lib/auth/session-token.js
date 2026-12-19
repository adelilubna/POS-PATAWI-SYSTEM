import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE_NAME = "patawi_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET must contain at least 32 characters.",
    );
  }

  return new TextEncoder().encode(secret);
}

export async function createSessionToken({ userId, role, sessionVersion = 0 }) {
  const expiresAt = new Date(
    Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  );

  return new SignJWT({ userId, role, sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getSessionSecret());
}

export async function verifySessionToken(token) {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.userId !== "string" ||
      !Number.isSafeInteger(payload.sessionVersion ?? 0) ||
      (payload.sessionVersion ?? 0) < 0 ||
      (payload.role !== "OWNER" && payload.role !== "KASIR")
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      role: payload.role,
      sessionVersion: payload.sessionVersion ?? 0,
    };
  } catch {
    return null;
  }
}
