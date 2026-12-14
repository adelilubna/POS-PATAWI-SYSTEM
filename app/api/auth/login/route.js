import { NextResponse } from "next/server";

import { createSession } from "@/lib/auth/session";
import { validateLoginInput } from "@/lib/validations/auth";
import {
  AuthenticationError,
  authenticateWithEmail,
} from "@/services/auth-service";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }

  const validation = validateLoginInput(body);

  if (!validation.success) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400 },
    );
  }

  try {
    const user = await authenticateWithEmail(
      validation.email,
      validation.password,
    );

    await createSession(user);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 },
      );
    }

    console.error("Login API failed.", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat masuk." },
      { status: 500 },
    );
  }
}
