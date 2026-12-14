import { SearchField } from "@/components/ui/search-field";

export function ProductSearch({ value, onChange }) {
  return (
    <SearchField
      id="pos-product-search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Cari nama atau SKU produk..."
      className="w-full"
    />
  );
}
