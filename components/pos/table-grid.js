import { Check, Table2 } from "lucide-react";

const statusLabels = {
  AVAILABLE: "Tersedia",
  OCCUPIED: "Digunakan",
  RESERVED: "Dipesan",
};

export function TableGrid({ tables, selectedId, onSelect }) {
  if (tables.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-patawi-deep/20 p-4 text-sm text-patawi-muted">
        Tidak ada meja aktif.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-patawi-text">
        Pilih nomor meja
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-2">
        {tables.map((table) => {
          const available = table.status === "AVAILABLE";
          const selected = selectedId === table.id;

          return (
            <button
              key={table.id}
              type="button"
              disabled={!available}
              aria-pressed={selected}
              onClick={() => onSelect(table.id)}
              className={`relative min-h-20 rounded-lg border p-3 text-left transition-colors ${
                selected
                  ? "border-patawi-deep bg-patawi-sage"
                  : available
                    ? "border-patawi-deep/20 bg-white hover:border-patawi-deep hover:bg-patawi-warm"
                    : "cursor-not-allowed border-patawi-deep/10 bg-patawi-warm text-patawi-muted"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <Table2 aria-hidden="true" className="size-4" />
                Meja {table.number}
              </span>
              <span className="mt-2 block text-xs">
                {statusLabels[table.status]} · {table.capacity} orang
              </span>
              {selected ? (
                <Check
                  aria-hidden="true"
                  className="absolute right-2 top-2 size-4 text-patawi-deep"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
