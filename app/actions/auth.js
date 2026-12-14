"use server";

import { redirect } from "next/navigation";

import { createSession, deleteSession } from "@/lib/auth/session";
import { getRoleHomePath } from "@/lib/auth/roles";
import { validateLoginInput } from "@/lib/validations/auth";
import {
  AuthenticationError,
  authenticateWithEmail,
} from "@/services/auth-service";

export async function login(_previousState, formData) {
  const validation = validateLoginInput({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!validation.success) {
    return {
      error: validation.error,
    };
  }

  let user;

  try {
    user = await authenticateWithEmail(
      validation.email,
      validation.password,
    );
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return {
        error: "Email atau password salah.",
      };
    }

    console.error("Login failed.", error);
    return {
      error: "Terjadi kesalahan saat masuk. Silakan coba lagi.",
    };
  }

  try {
    await createSession(user);
  } catch (error) {
    console.error("Session creation failed.", error);
    return {
      error: "Sesi tidak dapat dibuat. Silakan coba lagi.",
    };
  }

  redirect(getRoleHomePath(user.role));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
