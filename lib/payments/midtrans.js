import "server-only";
import { isMidtransKeyConfigured } from "@/lib/payments/key-format";

export class MidtransError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function getMidtransConfig() {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim();
  const clientKey = (process.env.MIDTRANS_CLIENT_KEY || "").trim();
  const mode = (process.env.MIDTRANS_IS_PRODUCTION ?? "false").trim().toLowerCase();
  if (mode === "true") throw new MidtransError("Integrasi ini menggunakan Midtrans Sandbox.", 503);
  if (mode !== "false") throw new MidtransError("MIDTRANS_IS_PRODUCTION harus false untuk mode Sandbox.", 503);
  if (!isMidtransKeyConfigured(serverKey) || !isMidtransKeyConfigured(clientKey)) {
    throw new MidtransError("Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY di .env.local atau .env pada root project.", 503);
  }
  return { serverKey, clientKey };
}

export async function midtransRequest(path, { snap = false, body } = {}) {
  const { serverKey } = getMidtransConfig();
  let response;
  try {
    response = await fetch((snap ? "https://app.sandbox.midtrans.com/snap/v1" : "https://api.sandbox.midtrans.com/v2") + path, {
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: "Basic " + Buffer.from(serverKey + ":").toString("base64"),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new MidtransError("Midtrans belum merespons. Gunakan Cek status sebelum mencoba pembayaran baru.");
  }
  const data = await response.json().catch(() => ({}));
  if (!snap && (response.status === 404 || String(data.status_code) === "404")) return null;
  if (!response.ok || (data.status_code && !["200", "201", "202"].includes(String(data.status_code)))) {
    const status = response.status >= 400 ? response.status : 502;
    const message = status === 401
      ? "Midtrans Sandbox menolak Server Key (401). Periksa key Sandbox yang aktif di .env.local atau .env, lalu restart server."
      : status === 403
        ? "Akses Midtrans ditolak (403). Periksa izin Server Key: Snap Checkout Write dan Core API Read."
        : "Permintaan Midtrans gagal. Periksa konfigurasi Sandbox atau cek status kembali.";
    throw new MidtransError(message, status);
  }
  return data;
}
