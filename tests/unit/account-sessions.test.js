import assert from "node:assert/strict";
import { test } from "node:test";
import { SignJWT } from "jose";
import { createSessionToken, verifySessionToken } from "../../lib/auth/session-token.js";

test("session tokens carry the account version and accept legacy version zero", async () => {
  const previous = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "account-tests-session-secret-at-least-32-characters";
  try {
    const token = await createSessionToken({ userId: "user", role: "KASIR", sessionVersion: 3 });
    assert.equal((await verifySessionToken(token)).sessionVersion, 3);
    const legacy = await new SignJWT({ userId: "user", role: "OWNER" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(process.env.SESSION_SECRET));
    assert.equal((await verifySessionToken(legacy)).sessionVersion, 0);
    for (const sessionVersion of [-1, "3", 1.5]) {
      const invalid = await createSessionToken({ userId: "user", role: "KASIR", sessionVersion });
      assert.equal(await verifySessionToken(invalid), null);
    }
  } finally {
    if (previous === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previous;
  }
});
