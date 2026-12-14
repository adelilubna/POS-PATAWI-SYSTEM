import { EmptyState } from "@/components/ui/empty-state";
import { ProductCard } from "@/components/pos/product-card";

export function ProductGrid({ products, onAdd }) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="Produk tidak ditemukan"
        description="Coba kata kunci atau kategori lain."
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}
