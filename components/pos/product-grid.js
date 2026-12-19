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
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          eager={index < 8}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}
