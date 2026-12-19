"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, RefreshCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils/format";

const operationOptions = {
  RESTOCK: "Stok masuk",
  RETURN: "Stok keluar",
  ADJUSTMENT: "Stock adjustment",
};

const movementLabels = {
  ...operationOptions,
  SALE: "Penjualan",
  VOID_REVERSAL: "Pembatalan transaksi",
};

export function InventoryManager({ canMutate = false }) {
  const { showToast } = useToast();
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [movementPagination, setMovementPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const [movementType, setMovementType] = useState("");
  const [loading, setLoading] = useState(true);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [operation, setOperation] = useState("RESTOCK");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
        lowStockOnly: String(lowStockOnly),
      });

      if (search) params.set("search", search);

      const endpoint = canMutate
        ? "/api/owner/inventory"
        : "/api/cashier/inventory";
      const response = await fetch(`${endpoint}?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setInventory(result.inventory);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [canMutate, lowStockOnly, page, search, showToast]);

  const loadMovements = useCallback(async () => {
    if (!canMutate) {
      return;
    }

    try {
      const params = new URLSearchParams({
        page: String(movementPage),
        pageSize: "10",
      });

      if (movementType) params.set("type", movementType);
      if (search) params.set("search", search);

      const response = await fetch(
        `/api/owner/inventory/movements?${params}`,
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setMovements(result.movements);
      setMovementPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    }
  }, [canMutate, movementPage, movementType, search, showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadInventory, 0);
    const interval = setInterval(() => { if (document.visibilityState === "visible") loadInventory(); }, 30000);
    window.addEventListener("focus", loadInventory);
    return () => { clearTimeout(timeoutId); clearInterval(interval); window.removeEventListener("focus", loadInventory); };
  }, [loadInventory]);

  useEffect(() => {
    const timeoutId = setTimeout(loadMovements, 0);
    return () => clearTimeout(timeoutId);
  }, [loadMovements]);

  function openMovement(item) {
    setSelectedProduct(item);
    setOperation("RESTOCK");
    setQuantity("");
    setReason("");
    setMovementModalOpen(true);
  }

  async function recordMovement(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/owner/inventory/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.product.id,
          operation,
          quantity,
          reason,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast("Pergerakan stok berhasil dicatat.", "success");
      setMovementModalOpen(false);
      loadInventory();
      loadMovements();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  const inventoryColumns = [
    {
      key: "product",
      header: "Produk",
      render: (_, item) => (
        <div>
          <p className="font-semibold">{item.product.name}</p>
          <p className="text-xs text-patawi-muted">{item.product.sku}</p>
        </div>
      ),
    },
    {
      key: "quantity",
      header: "Stok",
      render: (value, item) => (
        <Badge
          variant={
            item.lowStockThreshold > 0 &&
            value <= item.lowStockThreshold
              ? "warning"
              : "success"
          }
        >
          {value}
        </Badge>
      ),
    },
    {
      key: "reservedQuantity",
      header: "Reserved",
    },
    {
      key: "lowStockThreshold",
      header: "Minimum",
    },
    {
      key: "actions",
      header: "Aksi",
      render: (_, item) =>
        canMutate ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openMovement(item)}
          >
            Catat Stok
          </Button>
        ) : (
          <span className="text-xs text-patawi-muted">Hanya lihat</span>
        ),
    },
  ];

  const movementColumns = [
    {
      key: "product",
      header: "Produk",
      render: (_, movement) => movement.product.name,
    },
    {
      key: "type",
      header: "Jenis",
      render: (value) => movementLabels[value] ?? value,
    },
    {
      key: "quantityDelta",
      header: "Perubahan",
      render: (value) => (value > 0 ? `+${value}` : value),
    },
    {
      key: "quantityAfter",
      header: "Stok akhir",
    },
    {
      key: "actor",
      header: "Dicatat oleh",
      render: (_, movement) => movement.actor.name,
    },
    {
      key: "createdAt",
      header: "Waktu",
      render: (value) => formatDateTime(value),
    },
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold text-patawi-text">
          Inventori Stok
        </h1>
        <p className="mt-2 text-sm text-patawi-muted">
          {canMutate
            ? "Catat stok masuk, keluar, dan penyesuaian dengan histori lengkap."
            : "Lihat ketersediaan produk tanpa mengubah stok."}
        </p>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-3">
        <SearchField
          id="inventory-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari produk atau SKU..."
        />
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 bg-white px-4 text-sm">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(event) => {
              setLowStockOnly(event.target.checked);
              setPage(1);
            }}
          />
          Hanya stok rendah
        </label>
        {canMutate ? (
          <Select
            id="movement-type-filter"
            aria-label="Filter jenis pergerakan"
            value={movementType}
            onChange={(event) => {
              setMovementType(event.target.value);
              setMovementPage(1);
            }}
          >
            <option value="">Semua jenis pergerakan</option>
            {Object.entries(operationOptions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        ) : null}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : inventory.length === 0 ? (
        <EmptyState
          title="Inventory belum tersedia"
          description="Tidak ada stok yang sesuai dengan filter."
        />
      ) : (
        <>
          <DataTable
            columns={inventoryColumns}
            rows={inventory}
            rowKey={(row) => row.id}
          />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      {canMutate ? (
        <section className="border-t border-patawi-deep/15 pt-6">
          <h2 className="text-xl font-semibold text-patawi-text">
            Riwayat Pergerakan Stok
          </h2>
          <p className="mt-2 text-sm text-patawi-muted">
            Semua perubahan stok dicatat beserta aktor dan waktu.
          </p>
          <div className="mt-5">
            {movements.length === 0 ? (
              <EmptyState
                title="Belum ada pergerakan"
                description="Pergerakan stok akan muncul setelah stok dicatat."
              />
            ) : (
              <>
                <DataTable
                  columns={movementColumns}
                  rows={movements}
                  rowKey={(row) => row.id}
                />
                <Pagination
                  page={movementPagination.page}
                  totalPages={movementPagination.totalPages}
                  onPageChange={setMovementPage}
                />
              </>
            )}
          </div>
        </section>
      ) : null}

      <Modal
        open={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        title={`Catat stok - ${selectedProduct?.product.name ?? ""}`}
        description="Setiap perubahan stok akan disimpan ke histori."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setMovementModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="inventory-movement-form"
              disabled={saving}
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </>
        }
      >
        <form
          id="inventory-movement-form"
          onSubmit={recordMovement}
          className="space-y-4"
        >
          <Select
            id="movement-operation"
            label="Jenis perubahan"
            value={operation}
            onChange={(event) => setOperation(event.target.value)}
          >
            {Object.entries(operationOptions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            id="movement-quantity"
            label={
              operation === "ADJUSTMENT"
                ? "Jumlah stok setelah penyesuaian"
                : "Jumlah"
            }
            type="number"
            min="0"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            required
          />
          <Input
            id="movement-reason"
            label="Alasan"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            hint="Contoh: penerimaan barang, rusak, atau koreksi stok."
          />
          <div className="flex items-center gap-3 text-sm text-patawi-muted">
            {operation === "RESTOCK" ? (
              <ArrowUpFromLine aria-hidden="true" className="size-5" />
            ) : operation === "RETURN" ? (
              <ArrowDownToLine aria-hidden="true" className="size-5" />
            ) : (
              <RefreshCcw aria-hidden="true" className="size-5" />
            )}
            Perubahan akan divalidasi dan dicatat dalam satu transaksi database.
          </div>
        </form>
      </Modal>
    </div>
  );
}
