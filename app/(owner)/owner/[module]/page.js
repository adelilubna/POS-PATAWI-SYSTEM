import { notFound } from "next/navigation";

const ownerModules = {
  pos: "POS",
  products: "Produk",
  inventory: "Inventori",
  cashiers: "Kasir",
  settings: "Pengaturan",
};

export default async function OwnerModulePage({ params }) {
  const { module } = await params;
  const title = ownerModules[module];

  if (!title) {
    notFound();
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold text-[#172D28]">{title}</h1>
      <p className="mt-3 text-sm text-[#29483C]">
        Modul OWNER telah dilindungi oleh authorization server-side.
      </p>
    </section>
  );
}
