import { PackageX } from "lucide-react";
import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils/format";

export function ProductCard({ product, onAdd }) {
  const available =
    product.trackStock
      ? product.stockQuantity > 0
      : true;

  return (
    <button
      type="button"
      disabled={!available}
      onClick={() => onAdd(product)}
      className="group flex min-h-52 w-full flex-col overflow-hidden rounded-xl border border-patawi-deep/15 bg-white text-left transition-colors hover:border-patawi-deep/40 hover:bg-patawi-warm disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="relative h-28 w-full bg-patawi-sage/50">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.imageAlt ?? product.name}
            width={320}
            height={160}
            unoptimized
            loading="eager"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center">
            <PackageX
              aria-hidden="true"
              className="size-8 text-patawi-muted"
            />
          </div>
        )}
        {!available ? (
          <span className="absolute inset-0 grid place-items-center bg-patawi-forest/70 text-sm font-semibold text-white">
            Stok habis
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-patawi-text">{product.name}</h3>
          {available ? (
            <Badge variant="success">Tersedia</Badge>
          ) : (
            <Badge variant="danger">Habis</Badge>
          )}
        </div>
        <p className="mt-auto pt-4 text-base font-semibold text-patawi-deep">
          {formatCurrency(product.price)}
        </p>
        {product.trackStock ? (
          <p className="mt-1 text-xs text-patawi-muted">
            Stok: {product.stockQuantity}
          </p>
        ) : null}
      </div>
    </button>
  );
}
