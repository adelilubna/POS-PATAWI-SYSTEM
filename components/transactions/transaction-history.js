"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";

import { ReceiptPreview } from "@/components/receipts/receipt-preview";
import { TransactionDetailModal } from "@/components/transactions/transaction-detail-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

export function TransactionHistory() {
  const { showToast } = useToast();
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [orderType, setOrderType] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });

      if (search) {
        params.set("search", search);
      }
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (paymentMethod) {
        params.set("paymentMethod", paymentMethod);
      }
      if (orderType) params.set("orderType", orderType);

      const response = await fetch(`/api/transactions?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setTransactions(result.transactions);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [from, orderType, page, paymentMethod, search, showToast, to]);

  useEffect(() => {
    const timeoutId = setTimeout(loadTransactions, 0);
    return () => clearTimeout(timeoutId);
  }, [loadTransactions]);

  async function openReceipt(transactionId) {
    try {
      const response = await fetch(
        `/api/transactions/${transactionId}/receipt`,
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setReceipt(result);
      setReceiptOpen(true);
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function openDetail(transactionId) {
    try {
      const response = await fetch(
        `/api/transactions/${transactionId}`,
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setDetail(result);
      setDetailOpen(true);
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  const columns = [
    {
      key: "transactionNumber",
      header: "Nomor",
      render: (value) => (
        <span className="font-semibold">{value}</span>
      ),
    },
    {
      key: "paidAt",
      header: "Waktu",
      render: (value) => formatDateTime(value),
    },
    {
      key: "cashierName",
      header: "Kasir",
    },
    {
      key: "customerName",
      header: "Pelanggan",
      render: (value) => value ?? "Walk-in",
    },
    {
      key: "orderType",
      header: "Order",
      render: (value) =>
        value === "DINE_IN" ? "Dine In" : "Take Away",
    },
    {
      key: "tableNumber",
      header: "Meja",
      render: (value, transaction) =>
        transaction.orderType === "DINE_IN"
          ? value ?? "-"
          : "-",
    },
    {
      key: "totalAmount",
      header: "Total",
      render: (value) => formatCurrency(value),
    },
    {
      key: "paymentMethods",
      header: "Pembayaran",
      render: (value) =>
        value.map((method) => (
          <Badge key={method} variant="info">
            {method}
          </Badge>
        )),
    },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <Badge variant={value === "PAID" ? "success" : "danger"}>
          {value}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (_, transaction) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openDetail(transaction.id)}
          >
            Detail
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openReceipt(transaction.id)}
          >
            <Printer aria-hidden="true" className="mr-2 size-4" />
            Reprint
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold text-patawi-text">
          Riwayat Transaksi
        </h1>
        <p className="mt-2 text-sm text-patawi-muted">
          Preview dan cetak ulang struk transaksi yang sudah dibayar.
        </p>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-2 xl:grid-cols-5">
        <SearchField
          id="transaction-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari nomor transaksi, kasir, atau pelanggan..."
        />
        <input
          aria-label="Tanggal mulai"
          type="date"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            setPage(1);
          }}
          className="min-h-11 rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm"
        />
        <input
          aria-label="Tanggal selesai"
          type="date"
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
            setPage(1);
          }}
          className="min-h-11 rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm"
        />
        <Select
          id="history-payment-filter"
          aria-label="Filter metode pembayaran"
          value={paymentMethod}
          onChange={(event) => {
            setPaymentMethod(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua pembayaran</option>
          <option value="CASH">Cash</option>
          <option value="TRANSFER">Transfer</option>
          <option value="QRIS">QRIS</option>
        </Select>
        <Select
          id="history-order-filter"
          aria-label="Filter jenis order"
          value={orderType}
          onChange={(event) => {
            setOrderType(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua order</option>
          <option value="DINE_IN">Dine In</option>
          <option value="TAKE_AWAY">Take Away</option>
        </Select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : transactions.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi"
          description="Transaksi berhasil dibayar akan muncul di sini."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={transactions}
            rowKey={(row) => row.id}
          />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      <ReceiptPreview
        key={receipt?.transaction?.id ?? "history-receipt"}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        receipt={receipt}
        defaultWidth={receipt?.paperWidth ?? "80"}
      />

      <TransactionDetailModal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        transaction={detail}
      />
    </div>
  );
}
