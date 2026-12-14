"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils/format";

const emptyForm = {
  name: "",
  sku: "",
  barcode: "",
  description: "",
  categoryId: "",
  price: "",
  costPrice: "",
  quantity: "0",
  lowStockThreshold: "0",
  trackStock: true,
  active: true,
};

export function ProductManager() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });

      if (search) params.set("search", search);
      if (categoryFilter) params.set("categoryId", categoryFilter);
      if (activeFilter) params.set("active", activeFilter);

      const response = await fetch(`/api/owner/products?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setProducts(result.products);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, categoryFilter, page, search, showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadProducts, 0);
    return () => clearTimeout(timeoutId);
  }, [loadProducts]);

  useEffect(() => {
    fetch("/api/owner/categories?pageSize=50")
      .then((response) => response.json())
      .then((result) => setCategories(result.categories ?? []))
      .catch(() => showToast("Kategori tidak dapat dimuat.", "error"));
  }, [showToast]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode ?? "",
      description: product.description ?? "",
      categoryId: product.category.id,
      price: String(product.price),
      costPrice: String(product.costPrice),
      quantity: String(product.inventory?.quantity ?? 0),
      lowStockThreshold: String(
        product.inventory?.lowStockThreshold ?? 0,
      ),
      trackStock: product.trackStock,
      active: product.active,
    });
    setImageFile(null);
    setModalOpen(true);
  }

  async function uploadImage() {
    if (!imageFile) {
      return null;
    }

    const formData = new FormData();
    formData.set("image", imageFile);

    const response = await fetch("/api/owner/products/upload", {
      method: "POST",
      body: formData,
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error);
    }

    return result.url;
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const imageUrl = await uploadImage();
      const body = {
        name: form.name,
        sku: form.sku,
        barcode: form.barcode || null,
        description: form.description || null,
        categoryId: form.categoryId,
        price: form.price,
        costPrice: form.costPrice,
        quantity: form.quantity,
        lowStockThreshold: form.lowStockThreshold,
        trackStock: form.trackStock,
        active: form.active,
        ...(imageUrl
          ? {
              imageUrl,
              imageAlt: form.name,
            }
          : {}),
      };

      const response = await fetch(
        editingId
          ? `/api/owner/products/${editingId}`
          : "/api/owner/products",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast(
        editingId ? "Produk berhasil diperbarui." : "Produk berhasil dibuat.",
        "success",
      );
      setModalOpen(false);
      loadProducts();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct() {
    try {
      const response = await fetch(
        `/api/owner/products/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast(
        result.deactivated
          ? "Produk dinonaktifkan karena masih memiliki riwayat."
          : "Produk berhasil dihapus.",
        "success",
      );
      setDeleteTarget(null);
      loadProducts();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  const columns = [
    {
      key: "name",
      header: "Produk",
      render: (_, product) => (
        <div>
          <p className="font-semibold">{product.name}</p>
          <p className="text-xs text-patawi-muted">{product.sku}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (_, product) => product.category.name,
    },
    {
      key: "price",
      header: "Harga",
      render: (value) => formatCurrency(value),
    },
    {
      key: "inventory",
      header: "Stok",
      render: (_, product) => (
        <Badge
          variant={
            product.inventory?.quantity <=
            product.inventory?.lowStockThreshold
              ? "warning"
              : "success"
          }
        >
          {product.inventory?.quantity ?? 0}
        </Badge>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (value) => (
        <Badge variant={value ? "success" : "neutral"}>
          {value ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (_, product) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Edit ${product.name}`}
            onClick={() => openEdit(product)}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="danger"
            aria-label={`Hapus ${product.name}`}
            onClick={() => setDeleteTarget(product)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-patawi-text">
            Manajemen Produk
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Kelola produk, harga, kategori, gambar, dan stok awal.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" className="mr-2 size-4" />
          Tambah Produk
        </Button>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-3">
        <SearchField
          id="product-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari nama, SKU, atau barcode..."
        />
        <Select
          id="product-category-filter"
          aria-label="Filter kategori"
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua kategori</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select
          id="product-active-filter"
          aria-label="Filter status"
          value={activeFilter}
          onChange={(event) => {
            setActiveFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua status</option>
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </Select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : products.length === 0 ? (
        <EmptyState
          title="Produk belum tersedia"
          description="Tambahkan produk pertama untuk mulai mengelola katalog."
          action={<Button onClick={openCreate}>Tambah Produk</Button>}
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={products}
            rowKey={(row) => row.id}
          />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Produk" : "Tambah Produk"}
        description="Lengkapi informasi produk dan stok awal."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="product-form"
              disabled={saving}
            >
              {saving ? "Menimpan..." : "Simpan"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={saveProduct} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="product-name"
              label="Nama produk"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
            />
            <Input
              id="product-sku"
              label="SKU"
              value={form.sku}
              onChange={(event) =>
                setForm({ ...form, sku: event.target.value })
              }
              required
            />
            <Input
              id="product-barcode"
              label="Barcode"
              value={form.barcode}
              onChange={(event) =>
                setForm({ ...form, barcode: event.target.value })
              }
            />
            <Select
              id="product-category"
              label="Kategori"
              value={form.categoryId}
              onChange={(event) =>
                setForm({ ...form, categoryId: event.target.value })
              }
              required
            >
              <option value="">Pilih kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
            <Input
              id="product-price"
              label="Harga jual"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(event) =>
                setForm({ ...form, price: event.target.value })
              }
              required
            />
            <Input
              id="product-cost"
              label="Harga modal"
              type="number"
              min="0"
              step="0.01"
              value={form.costPrice}
              onChange={(event) =>
                setForm({ ...form, costPrice: event.target.value })
              }
              required
            />
            <Input
              id="product-stock"
              label="Stok"
              type="number"
              min="0"
              value={form.quantity}
              onChange={(event) =>
                setForm({ ...form, quantity: event.target.value })
              }
              required
            />
            <Input
              id="product-min-stock"
              label="Minimum stok"
              type="number"
              min="0"
              value={form.lowStockThreshold}
              onChange={(event) =>
                setForm({
                  ...form,
                  lowStockThreshold: event.target.value,
                })
              }
              required
            />
          </div>
          <Input
            id="product-description"
            label="Deskripsi"
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
          />
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm text-patawi-text">
            <input
              type="checkbox"
              checked={form.trackStock}
              onChange={(event) =>
                setForm({ ...form, trackStock: event.target.checked })
              }
            />
            Lacak stok produk
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm text-patawi-text">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm({ ...form, active: event.target.checked })
              }
            />
            Produk aktif
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-patawi-text">
              Gambar produk
            </span>
            <span className="flex min-h-11 items-center gap-3 rounded-lg border border-dashed border-patawi-deep/30 px-4 text-sm text-patawi-muted">
              <ImagePlus aria-hidden="true" className="size-5" />
              {imageFile ? imageFile.name : "Pilih JPEG, PNG, atau WebP"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) =>
                setImageFile(event.target.files?.[0] ?? null)
              }
            />
          </label>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeProduct}
        title="Hapus produk?"
        description={
          deleteTarget
            ? `${deleteTarget.name} akan dihapus atau dinonaktifkan jika masih memiliki riwayat.`
            : ""
        }
        confirmLabel="Hapus"
        destructive
      />
    </div>
  );
}
