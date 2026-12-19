import { jsonError } from "@/lib/api/response";

export function accountErrorResponse(error) {
  const status = error instanceof TypeError || error instanceof SyntaxError ? 400 :
    error.name === "AccountError" && [400, 401, 403, 404, 409].includes(error.status) ? error.status : 500;
  if (status === 500) console.error("Account operation failed:", error.code || error.name);
  return jsonError(new Error(status === 500 ? "Akun belum dapat diproses. Silakan coba lagi." : error.message), status);
}
