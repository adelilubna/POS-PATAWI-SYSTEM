"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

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

const emptyForm = {
  name: "",
  description: "",
  sortOrder: "0",
  active: true,
};

export function CategoryManager() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });

      if (search) params.set("search", search);
      if (activeFilter) params.set("active", activeFilter);

      const response = await fetch(`/api/owner/categories?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setCategories(result.categories);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, page, search, showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadCategories, 0);
    return () => clearTimeout(timeoutId);
  }, [loadCategories]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(category) {
    setEditingId(category.id);
    setForm({
      name: category.name,
      description: category.description ?? "",
      sortOrder: String(category.sortOrder),
      active: category.active,
    });
    setModalOpen(true);
  }

  async function saveCategory(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/owner/categories/${editingId}`
          : "/api/owner/categories",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast(
        editingId
          ? "Kategori berhasil diperbarui."
          : "Kategori berhasil dibuat.",
        "success",
      );
      setModalOpen(false);
      loadCategories();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function removeCategory() {
    try {
      const response = await fetch(
        `/api/owner/categories/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast("Kategori berhasil dihapus.", "success");
      setDeleteTarget(null);
      loadCategories();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  const columns = [
    {
      key: "name",
      header: "Kategori",
      render: (_, category) => (
        <div>
          <p className="font-semibold">{category.name}</p>
          <p className="mt-1 text-xs text-patawi-muted">
            {category.description ?? "Tanpa deskripsi"}
          </p>
        </div>
      ),
    },
    {
      key: "productCount",
      header: "Produk",
      render: (value) => `${value} produk`,
    },
    {
      key: "sortOrder",
      header: "Urutan",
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
      render: (_, category) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Edit ${category.name}`}
            onClick={() => openEdit(category)}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="danger"
            aria-label={`Hapus ${category.name}`}
            disabled={category.productCount > 0}
            onClick={() => setDeleteTarget(category)}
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
            Manajemen Kategori
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Kelola kategori produk dan status tampilannya.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" className="mr-2 size-4" />
          Tambah Kategori
        </Button>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-2">
        <SearchField
          id="category-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari kategori..."
        />
        <Select
          id="category-active-filter"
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
        <LoadingSkeleton rows={5} />
      ) : categories.length === 0 ? (
        <EmptyState
          title="Kategori belum tersedia"
          description="Tambahkan kategori untuk mengelompokkan produk."
          action={<Button onClick={openCreate}>Tambah Kategori</Button>}
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={categories}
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
        title={editingId ? "Edit Kategori" : "Tambah Kategori"}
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
              form="category-form"
              disabled={saving}
            >
              {saving ? "Menimpan..." : "Simpan"}
            </Button>
          </>
        }
      >
        <form
          id="category-form"
          onSubmit={saveCategory}
          className="space-y-4"
        >
          <Input
            id="category-name"
            label="Nama kategori"
            value={form.name}
            onChange={(event) =>
              setForm({ ...form, name: event.target.value })
            }
            required
          />
          <Input
            id="category-description"
            label="Deskripsi"
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
          />
          <Input
            id="category-sort"
            label="Urutan"
            type="number"
            min="0"
            value={form.sortOrder}
            onChange={(event) =>
              setForm({ ...form, sortOrder: event.target.value })
            }
          />
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm({ ...form, active: event.target.checked })
              }
            />
            Kategori aktif
          </label>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeCategory}
        title="Hapus kategori?"
        description={
          deleteTarget
            ? `Kategori ${deleteTarget.name} akan dihapus permanen jika tidak digunakan produk.`
            : ""
        }
        confirmLabel="Hapus"
        destructive
      />
    </div>
  );
}
