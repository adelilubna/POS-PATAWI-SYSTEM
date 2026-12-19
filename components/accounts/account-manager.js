"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Pencil, Plus, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

const emptyForm = { name: "", username: "", email: "", password: "", role: "KASIR", active: true };

export function AccountManager({ currentUserId }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState("list");
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const submission = useRef(false);

  const readResponse = useCallback(async (response) => {
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        router.refresh();
      }
      throw new Error(result.error || "Permintaan belum dapat diproses.");
    }
    return result;
  }, [router]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "10", search });
      if (roleFilter) params.set("role", roleFilter);
      if (activeFilter) params.set("active", activeFilter);
      const result = await readResponse(await fetch("/api/owner/users?" + params, { cache: "no-store", signal: AbortSignal.timeout(10000) }));
      setUsers(result.users);
      setPagination(result.pagination);
    } catch (failure) {
      setError(failure.name === "TimeoutError" ? "Daftar akun belum merespons. Coba lagi." : failure.message);
    } finally { setLoading(false); }
  }, [page, search, roleFilter, activeFilter, readResponse]);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(loadUsers, 250);
    return () => clearTimeout(timer);
  }, [open, loadUsers]);

  const close = useCallback(() => {
    if (saving) return;
    setError(null);
    setPassword("");
    setConfirmation("");
    setForm((current) => ({ ...current, password: "" }));
    if (screen === "list") setOpen(false);
    else setScreen("list");
  }, [saving, screen]);

  function openCreate() {
    setTarget(null);
    setForm({ ...emptyForm });
    setSearch(""); setRoleFilter(""); setActiveFilter(""); setPage(1);
    setError(null); setScreen("form");
  }

  function openEdit(user) {
    setTarget(user);
    setForm({ name: user.name, username: user.username, email: user.email || "", role: user.role, active: user.active, password: "" });
    setError(null); setScreen("form");
  }

  async function mutate(url, method, body, message) {
    if (submission.current) return;
    submission.current = true;
    setSaving(true); setError(null);
    try {
      const result = await readResponse(await fetch(url, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      }));
      setForm((current) => ({ ...current, password: "" }));
      setPassword(""); setConfirmation("");
      if (result.requiresLogin) {
        showToast(message + " Silakan login kembali.", "success");
        router.replace("/login"); router.refresh();
        return;
      }
      showToast(message, "success");
      setScreen("list");
      await loadUsers();
      router.refresh();
    } catch (failure) { setError(failure.message); }
    finally { submission.current = false; setSaving(false); }
  }

  function saveAccount(event) {
    event.preventDefault();
    const { password: newPassword, ...profile } = form;
    void mutate(target ? "/api/owner/users/" + target.id : "/api/owner/users", target ? "PATCH" : "POST",
      target ? profile : { ...profile, password: newPassword }, target ? "Akun berhasil diperbarui." : "Akun berhasil ditambahkan.");
  }

  function savePassword(event) {
    event.preventDefault();
    if (password !== confirmation) { setError("Konfirmasi password tidak sesuai."); return; }
    void mutate("/api/owner/users/" + target.id + "/password", "POST", { password }, "Password berhasil direset. Sesi lama akun telah dibatalkan.");
  }

  const columns = [
    { key: "name", header: "Nama", render: (_, user) => (
      <div><p className="font-medium">{user.name}</p><p className="mt-1 text-xs text-neutral-500">@{user.username}{user.id === currentUserId ? " - Akun Anda" : ""}</p></div>
    ) },
    { key: "email", header: "Email", render: (email) => email || "-" },
    { key: "role", header: "Role", render: (role) => <Badge>{role === "OWNER" ? "Owner" : "Kasir"}</Badge> },
    { key: "active", header: "Status", render: (active) => <Badge variant={active ? "success" : "neutral"}>{active ? "Aktif" : "Nonaktif"}</Badge> },
    { key: "actions", header: "Aksi", render: (_, user) => (
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="ghost" aria-label={"Edit " + user.name} onClick={() => openEdit(user)}><Pencil aria-hidden="true" className="mr-1 size-3" />Edit</Button>
        <Button size="sm" variant="ghost" aria-label={"Reset password " + user.name} onClick={() => { setTarget(user); setPassword(""); setConfirmation(""); setError(null); setScreen("password"); }}><KeyRound aria-hidden="true" className="mr-1 size-3" />Reset password</Button>
        <Button size="sm" variant="secondary" disabled={user.id === currentUserId} aria-label={(user.active ? "Nonaktifkan " : "Aktifkan ") + user.name} onClick={() => { setTarget(user); setError(null); setScreen("status"); }}>{user.active ? "Nonaktifkan" : "Aktifkan"}</Button>
      </div>
    ) },
  ];
  const errorMessage = error ? <p role="alert" className="rounded-lg border border-neutral-300 bg-neutral-100 px-3 py-2 text-sm text-neutral-900">{error}</p> : null;
  const ownAccount = target?.id === currentUserId;

  return (
    <>
      <Button variant="secondary" onClick={() => { setScreen("list"); setError(null); setOpen(true); }}>
        <UsersRound aria-hidden="true" className="mr-2 size-4" />Kelola Akun
      </Button>
      <Modal open={open && screen === "list"} onClose={close} title="Kelola Akun" description="Tambah dan atur akses akun Patawi." size="lg">
        <div className="max-h-[65dvh] space-y-4 overflow-y-auto px-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-neutral-500">{pagination.total} akun</p>
            <Button onClick={openCreate}><Plus aria-hidden="true" className="mr-2 size-4" />Tambah Akun</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px_130px]">
            <Input id="account-search" label="Cari akun" type="search" placeholder="Nama, username, atau email" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            <Select id="account-role-filter" label="Filter role" value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}>
              <option value="">Semua role</option><option value="OWNER">Owner</option><option value="KASIR">Kasir</option>
            </Select>
            <Select id="account-active-filter" label="Filter status" value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value); setPage(1); }}>
              <option value="">Semua status</option><option value="true">Aktif</option><option value="false">Nonaktif</option>
            </Select>
          </div>
          {errorMessage}
          {loading ? <LoadingSkeleton rows={3} /> : (
            <DataTable columns={columns} rows={users} rowKey={(user) => user.id} emptyMessage="Tidak ada akun yang sesuai." />
          )}
          {error && !loading ? <Button variant="secondary" onClick={loadUsers}>Coba lagi</Button> : null}
          <Pagination page={page} totalPages={pagination.totalPages} onPageChange={setPage} />
          <p className="text-xs leading-relaxed text-neutral-500">Akun dinonaktifkan tanpa menghapus riwayat transaksi. Akun Owner yang sedang digunakan tetap aktif.</p>
        </div>
      </Modal>

      <Modal open={open && screen === "form"} onClose={close} title={target ? "Edit Akun" : "Tambah Akun"} description={target ? target.email : "Buat akun login Owner atau Kasir."} size="md"
        footer={<><Button variant="secondary" disabled={saving} onClick={close}>Kembali</Button><Button type="submit" form="account-profile-form" disabled={saving}>{saving ? "Menyimpan..." : "Simpan Akun"}</Button></>}>
        <form id="account-profile-form" onSubmit={saveAccount} className="grid max-h-[60dvh] gap-4 overflow-y-auto px-1 sm:grid-cols-2">
          <Input id="account-name" label="Nama lengkap" value={form.name} maxLength={191} required disabled={saving} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Input id="account-username" label="Username" value={form.username} maxLength={32} minLength={3} autoCapitalize="none" autoComplete="off" required disabled={saving} onChange={(event) => setForm({ ...form, username: event.target.value })} />
          <div className="sm:col-span-2"><Input id="account-email" label="Email" type="email" value={form.email} maxLength={191} autoComplete="off" required disabled={saving} onChange={(event) => setForm({ ...form, email: event.target.value })} /></div>
          {!target ? <div className="sm:col-span-2"><Input id="account-password" label="Password" type="password" value={form.password} minLength={12} maxLength={72} autoComplete="new-password" required disabled={saving} hint="Min. 12 karakter: huruf besar/kecil, angka, dan simbol." onChange={(event) => setForm({ ...form, password: event.target.value })} /></div> : null}
          <Select id="account-role" label="Role" value={form.role} disabled={saving || ownAccount} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="KASIR">Kasir</option><option value="OWNER">Owner</option></Select>
          <label className="flex min-h-11 items-center gap-2 self-end rounded-lg border border-neutral-200 px-3 text-sm"><input type="checkbox" checked={form.active} disabled={saving || ownAccount} onChange={(event) => setForm({ ...form, active: event.target.checked })} />Akun aktif</label>
          {ownAccount ? <p className="text-xs text-neutral-500 sm:col-span-2">Perubahan email mengharuskan Anda login kembali.</p> : null}
          <div className="sm:col-span-2">{errorMessage}</div>
        </form>
      </Modal>

      <Modal open={open && screen === "password"} onClose={close} title="Reset Password" description={target ? target.name + " - " + target.email : ""} size="sm"
        footer={<><Button variant="secondary" disabled={saving} onClick={close}>Kembali</Button><Button type="submit" form="account-password-form" disabled={saving}>{saving ? "Menyimpan..." : "Reset Password"}</Button></>}>
        <form id="account-password-form" onSubmit={savePassword} className="max-h-[60dvh] space-y-4 overflow-y-auto px-1">
          <Input id="account-new-password" label="Password baru" type="password" value={password} minLength={12} maxLength={72} autoComplete="new-password" required disabled={saving} hint="Min. 12 karakter: huruf besar/kecil, angka, dan simbol." onChange={(event) => setPassword(event.target.value)} />
          <Input id="account-confirm-password" label="Konfirmasi password" type="password" value={confirmation} minLength={12} maxLength={72} autoComplete="new-password" required disabled={saving} onChange={(event) => setConfirmation(event.target.value)} />
          <p className="text-xs leading-relaxed text-neutral-500">Semua sesi lama akun ini akan dibatalkan setelah password direset.</p>
          {errorMessage}
        </form>
      </Modal>

      <Modal open={open && screen === "status"} onClose={close} title={target?.active ? "Nonaktifkan akun?" : "Aktifkan akun?"} description={target?.name} size="sm"
        footer={<><Button variant="secondary" disabled={saving} onClick={close}>Batal</Button><Button disabled={saving} onClick={() => mutate("/api/owner/users/" + target.id, "PATCH", { active: !target.active }, target.active ? "Akun dinonaktifkan dan sesi lama dibatalkan." : "Akun diaktifkan. Pengguna dapat login kembali.")}>{saving ? "Menyimpan..." : target?.active ? "Nonaktifkan" : "Aktifkan"}</Button></>}>
        <p className="text-sm leading-relaxed text-neutral-600">{target?.active ? "Akun ini tidak dapat login dan sesi lamanya akan dibatalkan. Riwayat transaksi tetap tersimpan." : "Pengguna dapat login menggunakan email dan password akun ini."}</p>
        {error ? <div className="mt-4">{errorMessage}</div> : null}
      </Modal>
    </>
  );
}
