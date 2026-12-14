"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Pencil, Plus } from "lucide-react";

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
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
  active: true,
};

export function CustomerManager({ canEdit = false }) {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState([]);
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
  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });

      if (search) params.set("search", search);
      if (activeFilter) params.set("active", activeFilter);

      const response = await fetch(`/api/customers?${params}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setCustomers(result.customers);
      setPagination(result.pagination);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, page, search, showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadCustomers, 0);
    return () => clearTimeout(timeoutId);
  }, [loadCustomers]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(customer) {
    if (customer.isWalkIn) {
      return;
    }

    setEditingId(customer.id);
    setForm({
      name: customer.name,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      address: customer.address ?? "",
      active: customer.active,
    });
    setModalOpen(true);
  }

  async function saveCustomer(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch(
        editingId
          ? `/api/customers/${editingId}`
          : "/api/customers",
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
          ? "Customer berhasil diperbarui."
          : "Customer berhasil ditambahkan.",
        "success",
      );
      setModalOpen(false);
      loadCustomers();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(customer) {
    setHistoryCustomer(customer);
    setHistoryLoading(true);

    try {
      if (customer.isWalkIn) {
        setHistory([]);
        return;
      }

      const response = await fetch(
        `/api/customers/${customer.id}/transactions?pageSize=20`,
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setHistory(result.transactions);
    } catch (error) {
      showToast(error.message, "error");
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  const columns = [
    {
      key: "name",
      header: "Customer",
      render: (_, customer) => (
        <div>
          <p className="font-semibold">{customer.name}</p>
          <p className="mt-1 text-xs text-patawi-muted">
            {customer.phone ?? customer.email ?? "Tanpa identitas"}
          </p>
        </div>
      ),
    },
    {
      key: "transactionCount",
      header: "Transaksi",
      render: (value, customer) =>
        customer.isWalkIn ? "-" : `${value ?? 0}`,
    },
    {
      key: "active",
      header: "Status",
      render: (value, customer) =>
        customer.isWalkIn ? (
          <Badge variant="info">Pilihan transaksi</Badge>
        ) : (
          <Badge variant={value ? "success" : "neutral"}>
            {value ? "Aktif" : "Nonaktif"}
          </Badge>
        ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (_, customer) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Lihat ${customer.name}`}
            onClick={() => openHistory(customer)}
          >
            <Eye aria-hidden="true" className="size-4" />
          </Button>
          {canEdit && !customer.isWalkIn ? (
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Edit ${customer.name}`}
              onClick={() => openEdit(customer)}
            >
              <Pencil aria-hidden="true" className="size-4" />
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
            Customer
          </h1>
          <p className="mt-2 text-sm text-patawi-muted">
            Pilih Walk-in Customer atau tambahkan identitas customer.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" className="mr-2 size-4" />
          Tambah Customer
        </Button>
      </header>

      <div className="grid gap-3 border-y border-patawi-deep/15 py-4 sm:grid-cols-2">
        <SearchField
          id="customer-search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Cari nama, telepon, atau email..."
        />
        <Select
          id="customer-active-filter"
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
      ) : customers.length === 0 ? (
        <EmptyState
          title="Customer belum tersedia"
          description="Tambahkan customer untuk menyimpan identitas transaksi."
          action={<Button onClick={openCreate}>Tambah Customer</Button>}
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={customers}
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
        title={editingId ? "Edit Customer" : "Tambah Customer"}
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
              form="customer-form"
              disabled={saving}
            >
              {saving ? "Menimpan..." : "Simpan"}
            </Button>
          </>
        }
      >
        <form
          id="customer-form"
          onSubmit={saveCustomer}
          className="space-y-4"
        >
          <Input
            id="customer-name"
            label="Nama customer"
            value={form.name}
            onChange={(event) =>
              setForm({ ...form, name: event.target.value })
            }
            required
          />
          <Input
            id="customer-phone"
            label="Nomor telepon"
            value={form.phone}
            onChange={(event) =>
              setForm({ ...form, phone: event.target.value })
            }
          />
          <Input
            id="customer-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(event) =>
              setForm({ ...form, email: event.target.value })
            }
          />
          <Input
            id="customer-address"
            label="Alamat"
            value={form.address}
            onChange={(event) =>
              setForm({ ...form, address: event.target.value })
            }
          />
          {canEdit ? (
            <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) =>
                  setForm({ ...form, active: event.target.checked })
                }
              />
              Customer aktif
            </label>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={
          historyCustomer?.isWalkIn
            ? "Walk-in Customer"
            : `Riwayat ${historyCustomer?.name ?? ""}`
        }
        description={
          historyCustomer?.isWalkIn
            ? "Transaksi tanpa identitas pelanggan."
            : "Riwayat transaksi sesuai hak akses akun."
        }
        size="lg"
      >
        {historyLoading ? (
          <LoadingSkeleton rows={4} />
        ) : historyCustomer?.isWalkIn ? (
          <EmptyState
            title="Tanpa identitas"
            description="Walk-in Customer digunakan untuk transaksi tanpa data pelanggan."
          />
        ) : history.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi"
            description="Customer belum memiliki transaksi yang dapat dilihat."
          />
        ) : (
          <div className="divide-y divide-patawi-deep/10">
            {history.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div>
                  <p className="font-semibold text-patawi-text">
                    {transaction.transactionNumber}
                  </p>
                  <p className="mt-1 text-xs text-patawi-muted">
                    {formatDateTime(transaction.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">
                    {formatCurrency(transaction.totalAmount)}
                  </p>
                  <Badge
                    variant={
                      transaction.status === "PAID"
                        ? "success"
                        : "neutral"
                    }
                  >
                    {transaction.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
