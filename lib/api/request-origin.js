const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function isTrustedApiRequest(request) {
  if (safeMethods.has(request.method.toUpperCase())) return true;
  const url = new URL(request.url);
  // Midtrans notifications are independently reconciled with the provider.
  if (url.pathname === "/api/payments/midtrans/notification") return true;

  const origin = request.headers.get("origin");
  if (origin !== null) {
    try {
      // NextURL normalizes loopback addresses to localhost; Host retains the address used by the browser.
      const host = request.headers.get("host");
      const target = host ? new URL(url.protocol + "//" + host).origin : url.origin;
      return new URL(origin).origin === target;
    } catch {
      return false;
    }
  }
  // Postman and other non-browser clients omit both headers.
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin" || site === "none";
}
