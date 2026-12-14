export function ProductGrid({ products = [] }) {
  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-patawi-deep/20 p-8 text-center text-sm text-patawi-muted">
        Produk belum tersedia.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product) => (
        <article
          key={product.id}
          className="rounded-xl border border-patawi-deep/15 bg-white p-4"
        >
          <h3 className="font-semibold text-patawi-text">{product.name}</h3>
          <p className="mt-2 text-sm text-patawi-muted">
            {new Intl.NumberFormat("id-ID", {
              style: "currency",
              currency: "IDR",
              maximumFractionDigits: 0,
            }).format(product.price)}
          </p>
        </article>
      ))}
    </div>
  );
}
