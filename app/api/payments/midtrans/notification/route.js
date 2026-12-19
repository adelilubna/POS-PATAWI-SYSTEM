import { jsonError, jsonSuccess } from "@/lib/api/response";
import { parseRequiredString } from "@/lib/validations/master-data";
import { handleMidtransNotification } from "@/services/midtrans-service";

export async function POST(request) {
  try {
    const body = await request.json();
    const orderId = parseRequiredString(body.order_id, "Order ID", 64);
    return jsonSuccess(await handleMidtransNotification(orderId));
  } catch {
    return jsonError(new Error("Notifikasi belum dapat diverifikasi."), 503);
  }
}
