"use client";

import Script from "next/script";
import { isMidtransKeyConfigured } from "@/lib/payments/key-format";
import { useCallback, useEffect, useRef, useState } from "react";
import { QrCode, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

export function MidtransPayments({ payment, onPaid, onStockChanged }) {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [clientKey, setClientKey] = useState("");
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(null);
  const opened = useRef(null);
  const busy = useRef(new Set());
  const completed = useRef(new Set());

  useEffect(() => {
    let active = true;
    fetch("/api/payments/midtrans", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (active) {
          setPayments(result.transactions);
          setClientKey(result.clientKey);
        }
      })
      .catch((error) => { if (active) showToast(error.message, "error"); });
    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    if (!payment) return;
    const timer = setTimeout(() => {
      setClientKey(payment.clientKey);
      setPayments((current) => [payment, ...current.filter((item) => item.id !== payment.id)]);
    }, 0);
    return () => clearTimeout(timer);
  }, [payment]);

  const check = useCallback(async (id, silent = false) => {
    if (busy.current.has(id) || completed.current.has(id)) return;
    busy.current.add(id);
    setChecking(id);
    try {
      const response = await fetch("/api/payments/midtrans/" + id + "/status", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.status === "PAID") {
        completed.current.add(id);
        setPayments((current) => current.filter((item) => item.id !== id));
        await onPaid(result);
      } else if (result.status === "VOIDED") {
        completed.current.add(id);
        setPayments((current) => current.filter((item) => item.id !== id));
        showToast("Pembayaran " + result.transactionNumber + " berakhir. Stok reservasi dilepas.", "info");
        await onStockChanged(true);
      } else if (!silent) {
        showToast("Pembayaran masih menunggu. Selesaikan QRIS lalu cek status kembali.", "info");
      }
    } catch (error) {
      if (!silent) showToast(error.message, "error");
    } finally {
      busy.current.delete(id);
      setChecking(null);
    }
  }, [onPaid, onStockChanged, showToast]);

  const open = useCallback((item) => {
    if (!window.snap || !item.token) {
      showToast("Popup pembayaran belum siap. Coba buka kembali atau cek status.", "info");
      return;
    }
    window.snap.pay(item.token, {
      onSuccess: () => { void check(item.id); },
      onPending: () => { void check(item.id); },
      onError: () => { void check(item.id); },
      onClose: () => showToast("Pembayaran tersimpan. Buka QRIS atau cek status untuk melanjutkan.", "info"),
    });
  }, [check, showToast]);

  useEffect(() => {
    if (ready && payment?.token && opened.current !== payment.id) {
      opened.current = payment.id;
      open(payment);
    }
  }, [ready, payment, open]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") for (const item of payments) void check(item.id, true);
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [payments, check]);

  return (
    <>
      {isMidtransKeyConfigured(clientKey) ? (
        <Script
          id="midtrans-snap"
          src="https://app.sandbox.midtrans.com/snap/snap.js"
          data-client-key={clientKey}
          strategy="afterInteractive"
          onReady={() => setReady(true)}
          onError={() => showToast("Popup QRIS belum dapat dimuat. Periksa koneksi lalu muat ulang.", "error")}
        />
      ) : null}
      {payments.length > 0 ? (
        <section aria-label="Pembayaran QRIS menunggu" className="space-y-3 rounded-xl border border-neutral-300 bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <QrCode aria-hidden="true" className="size-5" /> Pembayaran QRIS menunggu
          </h2>
          <p className="text-xs leading-relaxed text-patawi-muted">
            Pembayaran tetap tersimpan saat halaman ditutup. Stok direservasi sampai pembayaran selesai atau kedaluwarsa.
          </p>
          {payments.map((item) => (
            <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{item.transactionNumber} · {formatCurrency(item.totalAmount)}</p>
                {item.expiresAt ? <p className="mt-1 text-xs text-patawi-muted">Batas pembayaran: {formatDateTime(item.expiresAt)}</p> : null}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={!ready || !item.token} onClick={() => open(item)}>Buka QRIS</Button>
                <Button size="sm" disabled={checking === item.id} onClick={() => check(item.id)}>
                  <RefreshCw aria-hidden="true" className={"mr-2 size-3 " + (checking === item.id ? "motion-safe:animate-spin" : "")} />
                  Cek status
                </Button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
    </>
  );
}
