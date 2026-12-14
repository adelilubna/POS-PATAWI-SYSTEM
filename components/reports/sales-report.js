"use client";

import { Download, Printer } from "lucide-react";

import {
  CategoryPerformanceChart,
  PaymentDistributionChart,
  SalesTrendChart,
} from "@/components/reports/report-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

const sourceColumns = [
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
    key: "cashierName",
    header: "Kasir",
  },
  {
    key: "totalAmount",
    header: "Total",
    render: (value) => formatCurrency(value),
  },
];

export function SalesReport({
  data,
  dateRange,
  groupBy,
}) {
  const summary = data.summary;
  const hasSales = summary.transactionCount > 0;

  return (
    <div className="report-print-host space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-patawi-deep">
            Sales & Financial Report
          </p>
          <h1 className="mt-1 text-3xl font-semibold text-patawi-text">
            Laporan Penjualan
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Semua angka berasal dari transaksi berstatus PAID.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={`/api/reports/export?from=${dateRange.from}&to=${dateRange.to}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-patawi-deep bg-white px-4 text-sm font-semibold text-patawi-deep hover:bg-patawi-sage"
          >
            <Download aria-hidden="true" className="mr-2 size-4" />
            Export Excel
          </a>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden="true" className="mr-2 size-4" />
            Cetak PDF
          </Button>
        </div>
      </header>

      <form
        method="get"
        className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-4"
      >
        <div>
          <label
            htmlFor="report-from"
            className="mb-2 block text-xs font-semibold text-patawi-muted"
          >
            Dari
          </label>
          <input
            id="report-from"
            name="from"
            type="date"
            defaultValue={dateRange.from}
            className="min-h-11 w-full rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="report-to"
            className="mb-2 block text-xs font-semibold text-patawi-muted"
          >
            Sampai
          </label>
          <input
            id="report-to"
            name="to"
            type="date"
            defaultValue={dateRange.to}
            className="min-h-11 w-full rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="report-group"
            className="mb-2 block text-xs font-semibold text-patawi-muted"
          >
            Periode
          </label>
          <select
            id="report-group"
            name="groupBy"
            defaultValue={groupBy}
            className="min-h-11 w-full rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm"
          >
            <option value="day">Harian</option>
            <option value="week">Mingguan</option>
            <option value="month">Bulanan</option>
          </select>
        </div>
        <button
          type="submit"
          className="min-h-11 self-end rounded-lg bg-patawi-deep px-4 text-sm font-semibold text-white"
        >
          Terapkan
        </button>
      </form>

      <section className="grid gap-5 border-y border-patawi-deep/15 py-5 sm:grid-cols-2 xl:grid-cols-3">
        {[
          ["Gross Sales", summary.grossSales],
          ["Net Sales", summary.netSales],
          ["Total Revenue", summary.totalRevenue],
          ["Estimated Gross Profit", summary.estimatedGrossProfit],
          ["Tax", summary.tax],
          ["Service Charge", summary.serviceCharge],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-sm text-patawi-muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-patawi-text">
              {formatCurrency(value)}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-5 border-b border-patawi-deep/15 pb-5 sm:grid-cols-3">
        <div>
          <p className="text-sm text-patawi-muted">Transaksi</p>
          <p className="mt-2 text-xl font-semibold">
            {summary.transactionCount.toLocaleString("id-ID")}
          </p>
        </div>
        <div>
          <p className="text-sm text-patawi-muted">
            Rata-rata transaksi
          </p>
          <p className="mt-2 text-xl font-semibold">
            {formatCurrency(summary.averageTransactionValue)}
          </p>
        </div>
        <div>
          <p className="text-sm text-patawi-muted">Discounts</p>
          <p className="mt-2 text-xl font-semibold">
            {formatCurrency(summary.discounts)}
          </p>
        </div>
      </section>

      {hasSales ? (
        <>
          <section className="border-t border-patawi-deep/15 pt-5">
            <h2 className="text-lg font-semibold">Sales Trend</h2>
            <div className="mt-5">
              <SalesTrendChart data={data.salesTrend} />
            </div>
          </section>

          <div className="grid gap-8 xl:grid-cols-2">
            <section className="border-t border-patawi-deep/15 pt-5">
              <h2 className="text-lg font-semibold">
                Payment Method Distribution
              </h2>
              <div className="mt-5">
                <PaymentDistributionChart
                  data={data.paymentDistribution}
                />
              </div>
            </section>
            <section className="border-t border-patawi-deep/15 pt-5">
              <h2 className="text-lg font-semibold">
                Category Performance
              </h2>
              <div className="mt-5">
                <CategoryPerformanceChart
                  data={data.categoryPerformance}
                />
              </div>
            </section>
          </div>

          <section className="border-t border-patawi-deep/15 pt-5">
            <h2 className="text-lg font-semibold">Best Selling Products</h2>
            <div className="mt-5 divide-y divide-patawi-deep/10">
              {data.bestSellingProducts.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <p className="font-medium">
                    {index + 1}. {product.productName}
                  </p>
                  <Badge variant="success">
                    {product.quantity} · {formatCurrency(product.revenue)}
                  </Badge>
                </div>
              ))}
            </div>
          </section>

          <section className="border-t border-patawi-deep/15 pt-5">
            <h2 className="text-lg font-semibold">
              Source Transactions
            </h2>
            <p className="mt-1 text-sm text-patawi-muted">
              Setiap angka ringkasan dapat ditelusuri ke nomor transaksi.
            </p>
            <div className="mt-5">
              <DataTable
                columns={sourceColumns}
                rows={data.sourceTransactions}
                rowKey={(row) => row.id}
              />
            </div>
          </section>
        </>
      ) : (
        <EmptyState
          title="Belum ada penjualan"
          description="Tidak ada transaksi PAID pada rentang tanggal ini."
        />
      )}
    </div>
  );
}
