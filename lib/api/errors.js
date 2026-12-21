const databaseErrors = {
  P2002: [409, "Data unik sudah digunakan. Periksa email, username, SKU, barcode, atau nama."],
  P2003: [409, "Data masih digunakan atau data terkait tidak ditemukan."],
  P2025: [404, "Data tidak ditemukan."],
  P2034: [409, "Data sedang berubah. Muat ulang lalu coba lagi."],
  P2000: [400, "Nilai input melebihi panjang yang diizinkan."],
  P2020: [400, "Nilai angka di luar batas yang diizinkan."],
};

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function normalizeApiError(error, requestedStatus = 500) {
  const known = Object.hasOwn(databaseErrors, error?.code) ? databaseErrors[error.code] : undefined;
  if (known) return { status: known[0], message: known[1] };

  const code = typeof error?.code === "string" ? error.code : "";
  if (/^(Prisma|DriverAdapter)/.test(error?.name || "") ||
      error?.clientVersion || /^(P\d{4}|ER_|ECONN|EHOST|ENET|EPIPE|ETIMEDOUT)/.test(code)) {
    return { status: 500, message: "Operasi database belum dapat diproses. Silakan coba lagi." };
  }
  if (error instanceof SyntaxError) {
    return { status: 400, message: "Format JSON tidak valid." };
  }
  const status = error instanceof ApiError ? error.status : requestedStatus;
  if (!Number.isInteger(status) || status < 400 || status > 599) {
    return { status: 500, message: "Terjadi kesalahan pada server." };
  }
  if (status >= 500 && error?.name !== "MidtransError") {
    return { status, message: "Terjadi kesalahan pada server. Silakan coba lagi." };
  }
  return {
    status,
    message: error instanceof Error ? error.message : "Permintaan tidak dapat diproses.",
  };
}
