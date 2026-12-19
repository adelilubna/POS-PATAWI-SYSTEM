import { Cake, CakeSlice, Coffee, Croissant, GlassWater, LayoutGrid, Milk } from "lucide-react";

const icons = {
  "Coffee-Free": Milk,
  "Frappe Drink": Coffee,
  "Refreshing Coffee": GlassWater,
  Cheesecake: Cake,
  "Slice Cake": CakeSlice,
  "Cake & Pastry": Croissant,
};

export function CategoryTabs({ categories, value, onChange }) {
  const items = [{ id: "all", name: "All Items" }, ...categories];

  function move(event, index) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    onChange(items[next].id);
    event.currentTarget.parentElement.children[next].focus();
  }

  return (
    <div role="tablist" aria-label="Kategori produk" className="grid grid-cols-4 gap-1.5 min-[1200px]:grid-cols-7">
      {items.map((item, index) => {
        const selected = value === item.id;
        const Icon = icons[item.name] || LayoutGrid;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => move(event, index)}
            className={"flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-md border px-1 py-2 text-center transition-colors " + (selected ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 bg-neutral-100 text-neutral-600 hover:border-neutral-400 hover:bg-neutral-200 hover:text-neutral-950")}
          >
            <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} />
            <span className="text-[10px] leading-3.5 font-medium">{item.name}</span>
          </button>
        );
      })}
    </div>
  );
}
