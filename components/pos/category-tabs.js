export function CategoryTabs({
  categories,
  value,
  onChange,
}) {
  const items = [
    { id: "all", name: "Semua Produk" },
    ...categories,
  ];

  return (
    <div
      role="tablist"
      aria-label="Kategori produk"
      className="scrollbar-subtle flex gap-2 overflow-x-auto pb-1"
    >
      {items.map((item) => {
        const selected = value === item.id;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={`min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold ${
              selected
                ? "bg-patawi-deep text-white"
                : "border border-patawi-deep/20 bg-white text-patawi-deep hover:bg-patawi-sage"
            }`}
          >
            {item.name}
          </button>
        );
      })}
    </div>
  );
}
