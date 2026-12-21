export function validateLoginInput(input) {
  const email =
    typeof input?.email === "string"
      ? input.email.trim().toLowerCase()
      : "";
  const password =
    typeof input?.password === "string" ? input.password : "";

  if (email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      success: false,
      error: "Masukkan alamat email yang valid.",
    };
  }

  if (new TextEncoder().encode(password).length > 72) {
    return { success: false, error: "Password maksimal 72 byte." };
  }

  if (password.length < 8) {
    return {
      success: false,
      error: "Password harus terdiri dari minimal 8 karakter.",
    };
  }

  return {
    success: true,
    email,
    password,
  };
}
