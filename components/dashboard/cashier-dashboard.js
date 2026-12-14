import { ReceiptText, TrendingUp } from "lucide-react";
import Link from "next/link";

import { DashboardDateFilter } from "@/components/dashboard/date-filter";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { DataTable } from "@/components/ui/data-table";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

const transactionColumns = [
  {
    key: "transactionNumber",
    header: "Nomor",
  },
  {
    key: "paidAt",
    header: "Waktu",
    render: (value) => formatDateTime(value),
  },
  {
    key: "orderType",
    header: "Jenis",
  },
  {
    key: "totalAmount",
    header: "Total",
    render: (value) => formatCurrency(value),
  },
];

export function CashierDashboard({
  data,
  dateRange,
  invalidDateRange,
}) {
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-patawi-deep">Kasir Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-patawi-text">
            Penjualan Personal
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Data hanya mencakup transaksi yang diproses oleh akun ini.
          </p>
        </div>
        <DashboardDateFilter
          from={dateRange.from}
          to={dateRange.to}
          invalid={invalidDateRange}
        />
      </header>

      <section className="grid gap-5 border-y border-patawi-deep/15 py-5 sm:grid-cols-2">
        <MetricCard
          label="Penjualan Personal"
          value={formatCurrency(data.sales)}
          detail="Transaksi PAID"
          icon={TrendingUp}
        />
        <MetricCard
          label="Jumlah Transaksi"
          value={data.transactionCount.toLocaleString("id-ID")}
          detail="Diproses oleh akun ini"
          icon={ReceiptText}
        />
      </section>

      <DashboardSection
        title="Akses Cepat POS"
        description="Mulai transaksi baru dengan antarmuka POS."
        action={
          <Link
            href="/cashier/pos"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-patawi-deep px-4 text-sm font-semibold text-white hover:bg-patawi-forest"
          >
            Buka POS
          </Link>
        }
      />

      <DashboardSection
        title="Transaksi Personal Terbaru"
        description="Transaksi berhasil dibayar oleh akun ini."
      >
        <DataTable
          columns={transactionColumns}
          rows={data.recentTransactions}
          rowKey={(row) => row.id}
          emptyMessage="Belum ada transaksi berhasil pada periode ini."
        />
      </DashboardSection>
    </div>
  );
}
