import { notFound } from "next/navigation";

const cashierModules = {
  pos: "POS Kasir",
  history: "Riwayat Transaksi",
};

export default async function CashierModulePage({ params }) {
  const { module } = await params;
  const title = cashierModules[module];

  if (!title) {
    notFound();
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold text-[#172D28]">{title}</h1>
      <p className="mt-3 text-sm text-[#29483C]">
        Modul KASIR telah dilindungi oleh authorization server-side.
      </p>
    </section>
  );
}
