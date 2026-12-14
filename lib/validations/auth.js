export function validateLoginInput(input) {
  const email =
    typeof input?.email === "string"
      ? input.email.trim().toLowerCase()
      : "";
  const password =
    typeof input?.password === "string" ? input.password : "";

  if (!email || !email.includes("@")) {
    return {
      success: false,
      error: "Masukkan alamat email yang valid.",
    };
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
