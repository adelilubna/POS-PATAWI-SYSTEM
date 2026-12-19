import { AlertTriangle, ReceiptText, ShoppingBag, TrendingUp } from "lucide-react";

import { AccountManager } from "@/components/accounts/account-manager";
import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh";
import { DashboardDateFilter } from "@/components/dashboard/date-filter";
import {
  PaymentSummaryChart,
  SalesTrendChart,
} from "@/components/dashboard/dashboard-charts";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

const transactionColumns = [
  {
    key: "transactionNumber",
    header: "Nomor",
  },
  {
    key: "cashierName",
    header: "Kasir",
  },
  {
    key: "paidAt",
    header: "Waktu",
    render: (value) => formatDateTime(value),
  },
  {
    key: "totalAmount",
    header: "Total",
    render: (value) => formatCurrency(value),
  },
];

export function OwnerDashboard({
  currentUserId,
  data,
  dateRange,
  invalidDateRange,
}) {
  const hasSales = data.transactionCount > 0;

  return (
    <div className="space-y-8">
      <DashboardRefresh />
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-patawi-deep">Owner Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-patawi-text">
            Ringkasan Penjualan
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Hanya transaksi berstatus PAID yang dihitung.
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <DashboardDateFilter
            from={dateRange.from}
            to={dateRange.to}
            invalid={invalidDateRange}
          />
          <AccountManager currentUserId={currentUserId} />
        </div>
      </header>

      <section className="grid gap-5 border-y border-patawi-deep/15 py-5 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Pendapatan"
          value={formatCurrency(data.revenue)}
          detail="Periode filter"
          icon={TrendingUp}
        />
        <MetricCard
          label="Total Transaksi"
          value={data.transactionCount.toLocaleString("id-ID")}
          detail="Transaksi berhasil dibayar"
          icon={ReceiptText}
        />
        <MetricCard
          label="Nilai Rata-rata"
          value={formatCurrency(data.averageTransaction)}
          detail="Per transaksi berhasil"
          icon={ShoppingBag}
        />
        <MetricCard
          label="Produk Aktif"
          value={data.activeProductCount.toLocaleString("id-ID")}
          detail={`${data.lowStockAlerts.length} peringatan stok rendah`}
          icon={AlertTriangle}
        />
      </section>

      <DashboardSection
        title="Tren Penjualan"
        description="Pendapatan harian dari transaksi berhasil dibayar."
      >
        {hasSales ? (
          <SalesTrendChart data={data.salesTrend} />
        ) : (
          <EmptyState
            title="Belum ada penjualan"
            description="Tidak ada transaksi PAID pada periode yang dipilih."
          />
        )}
      </DashboardSection>

      <div className="grid gap-8 xl:grid-cols-2">
        <DashboardSection
          title="Produk Paling Banyak Terjual"
          description="Produk dengan jumlah terbanyak pada periode ini."
        >
          {data.bestSellingProducts.length > 0 ? (
            <div className="divide-y divide-patawi-deep/10">
              {data.bestSellingProducts.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-medium text-patawi-text">
                      {index + 1}. {product.productName}
                    </p>
                    <p className="mt-1 text-xs text-patawi-muted">
                      {formatCurrency(product.revenue)}
                    </p>
                  </div>
                  <Badge variant="success">{product.quantity} terjual</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Belum ada produk terjual"
              description="Produk terlaris akan muncul setelah transaksi dibayar."
            />
          )}
        </DashboardSection>

        <DashboardSection
          title="Ringkasan Metode Pembayaran"
          description="Nominal pembayaran pada transaksi berhasil."
        >
          {data.paymentSummary.some((item) => item.amount > 0) ? (
            <>
              <PaymentSummaryChart data={data.paymentSummary} />
              <div className="grid gap-2 sm:grid-cols-3">
                {data.paymentSummary.map((item) => (
                  <div key={item.method}>
                    <p className="text-xs text-patawi-muted">{item.method}</p>
                    <p className="mt-1 font-semibold text-patawi-text">
                      {formatCurrency(item.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              title="Belum ada pembayaran"
              description="Ringkasan metode pembayaran belum tersedia."
            />
          )}
        </DashboardSection>
      </div>

      <DashboardSection
        title="Peringatan Stok Rendah"
        description="Produk aktif yang mencapai atau melewati batas minimum."
      >
        {data.lowStockAlerts.length > 0 ? (
          <div className="divide-y divide-patawi-deep/10">
            {data.lowStockAlerts.slice(0, 8).map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div>
                  <p className="font-medium text-patawi-text">
                    {item.productName}
                  </p>
                  <p className="mt-1 text-xs text-patawi-muted">{item.sku}</p>
                </div>
                <Badge variant="warning">
                  {item.quantity} / {item.threshold}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Stok aman"
            description="Tidak ada produk aktif yang melewati batas minimum."
          />
        )}
      </DashboardSection>

      <DashboardSection
        title="Transaksi Terbaru"
        description="Transaksi berhasil dibayar pada periode yang dipilih."
      >
        <DataTable
          columns={transactionColumns}
          rows={data.recentTransactions}
          rowKey={(row) => row.id}
          emptyMessage="Tidak ada transaksi berhasil pada periode ini."
        />
      </DashboardSection>
    </div>
  );
}
