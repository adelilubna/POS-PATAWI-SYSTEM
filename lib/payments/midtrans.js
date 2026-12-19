import "server-only";

export class MidtransError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function getMidtransConfig() {
  const serverKey = process.env.MIDTRANS_SERVER_KEY || "";
  const clientKey = process.env.MIDTRANS_CLIENT_KEY || "";
  if (process.env.MIDTRANS_IS_PRODUCTION === "true") throw new MidtransError("Integrasi ini menggunakan Midtrans Sandbox.", 503);
  if (!serverKey.startsWith("SB-Mid-server-") || !clientKey.startsWith("SB-Mid-client-") || /REPLACE|CHANGE|YOUR_/i.test(serverKey + clientKey)) {
    throw new MidtransError("Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY Sandbox di .env.local terlebih dahulu.", 503);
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
    throw new MidtransError("Permintaan Midtrans gagal. Periksa konfigurasi Sandbox atau cek status kembali.", response.status >= 400 ? response.status : 502);
  }
  return data;
}
