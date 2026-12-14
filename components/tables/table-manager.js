"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";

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
  number: "",
  capacity: "2",
  active: true,
};

export function TableManager() {
  const { showToast } = useToast();
  const [tables, setTables] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const loadTables = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });

      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      if (activeFilter) params.set("active", activeFilter);

      const response = await fetch(`/api/owner/tables?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setTables(result.tables);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, page, search, showToast, statusFilter]);

  useEffect(() => {
    const timeoutId = setTimeout(loadTables, 0);
    return () => clearTimeout(timeoutId);
  }, [loadTables]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(table) {
    setEditingId(table.id);
    setForm({
      number: table.number,
      capacity: String(table.capacity),
      active: table.active,
    });
    setModalOpen(true);
  }

  async function saveTable(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/owner/tables/${editingId}`
          : "/api/owner/tables",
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
          ? "Meja berhasil diperbarui."
          : "Meja berhasil ditambahkan.",
        "success",
      );
      setModalOpen(false);
      loadTables();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function deactivateTable() {
    try {
      const response = await fetch(
        `/api/owner/tables/${deactivateTarget.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: false }),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast("Meja berhasil dinonaktifkan.", "success");
      setDeactivateTarget(null);
      loadTables();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  const columns = [
    {
      key: "number",
      header: "Nomor Meja",
      render: (value) => (
        <span className="font-semibold text-patawi-text">
          Meja {value}
        </span>
      ),
    },
    {
      key: "capacity",
      header: "Kapasitas",
      render: (value) => `${value} orang`,
    },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <Badge
          variant={
            value === "AVAILABLE"
              ? "success"
              : value === "OCCUPIED"
                ? "warning"
                : "info"
          }
        >
          {value === "AVAILABLE"
            ? "Tersedia"
            : value === "OCCUPIED"
              ? "Digunakan"
              : "Dipesan"}
        </Badge>
      ),
    },
    {
      key: "active",
      header: "Aktif",
      render: (value) => (
        <Badge variant={value ? "success" : "neutral"}>
          {value ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (_, table) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Edit meja ${table.number}`}
            onClick={() => openEdit(table)}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
          {table.active ? (
            <Button
              size="sm"
              variant="danger"
              aria-label={`Nonaktifkan meja ${table.number}`}
              onClick={() => setDeactivateTarget(table)}
            >
              Nonaktifkan
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-patawi-text">
            Manajemen Meja
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Kelola nomor meja, kapasitas, status, dan aktivitas.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" className="mr-2 size-4" />
          Tambah Meja
        </Button>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-3">
        <SearchField
          id="table-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari nomor meja..."
        />
        <Select
          id="table-status-filter"
          aria-label="Filter status meja"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua status</option>
          <option value="AVAILABLE">Tersedia</option>
          <option value="OCCUPIED">Digunakan</option>
          <option value="RESERVED">Dipesan</option>
        </Select>
        <Select
          id="table-active-filter"
          aria-label="Filter aktivitas meja"
          value={activeFilter}
          onChange={(event) => {
            setActiveFilter(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua aktivitas</option>
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </Select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tables.length === 0 ? (
        <EmptyState
          title="Meja belum tersedia"
          description="Tambahkan meja pertama untuk Dine In."
          action={<Button onClick={openCreate}>Tambah Meja</Button>}
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={tables}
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
        title={editingId ? "Edit Meja" : "Tambah Meja"}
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
              form="table-form"
              disabled={saving}
            >
              {saving ? "Menimpan..." : "Simpan"}
            </Button>
          </>
        }
      >
        <form
          id="table-form"
          onSubmit={saveTable}
          className="space-y-4"
        >
          <Input
            id="table-number"
            label="Nomor meja"
            value={form.number}
            onChange={(event) =>
              setForm({ ...form, number: event.target.value })
            }
            required
          />
          <Input
            id="table-capacity"
            label="Kapasitas"
            type="number"
            min="1"
            value={form.capacity}
            onChange={(event) =>
              setForm({ ...form, capacity: event.target.value })
            }
            required
          />
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm({ ...form, active: event.target.checked })
              }
            />
            Meja aktif
          </label>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={deactivateTable}
        title="Nonaktifkan meja?"
        description={
          deactivateTarget
            ? `Meja ${deactivateTarget.number} tidak dapat dipilih untuk pesanan baru.`
            : ""
        }
        confirmLabel="Nonaktifkan"
        destructive
      />
    </div>
  );
}
