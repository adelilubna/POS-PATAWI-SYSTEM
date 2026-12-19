"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";

export function ProductCard({ product, onAdd, eager = false }) {
  const [failedImage, setFailedImage] = useState(null);
  const available = !product.trackStock || product.stockQuantity > 0;

  return (
    <button
      type="button"
      disabled={!available}
      onClick={() => onAdd(product)}
      title={product.name}
      className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white text-left transition-[border-color,box-shadow,transform] enabled:hover:border-neutral-500 enabled:hover:shadow-md motion-safe:enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
    >
      <div className="relative h-24 w-full overflow-hidden bg-neutral-100 sm:h-28">
        <Image
          src={product.imageUrl && failedImage !== product.imageUrl ? product.imageUrl : "/images/menu-placeholder.svg"}
          alt={product.imageAlt ?? product.name}
          width={480}
          height={320}
          unoptimized
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailedImage(product.imageUrl)}
          className="h-full w-full object-cover grayscale motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
        />
        <span className="absolute top-1.5 right-1.5 rounded bg-white/95 px-1.5 py-1 text-[10px] font-medium text-neutral-800 shadow-sm">
          {product.trackStock ? "Stok: " + product.stockQuantity : "Tersedia"}
        </span>
        {available ? (
          <span aria-hidden="true" className="absolute right-2 bottom-2 grid size-6 place-items-center rounded-full bg-neutral-950 text-white shadow-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
            <Plus className="size-3.5" />
          </span>
        ) : (
          <span className="absolute inset-0 grid place-items-center bg-black/45 text-xs font-semibold tracking-wide text-white">
            Habis
          </span>
        )}
      </div>
      <div className="flex w-full flex-1 flex-col gap-1.5 p-2.5">
        <h3 className="min-h-8 text-xs leading-4 font-medium text-neutral-800">{product.name}</h3>
        <p className="mt-auto text-sm font-semibold tracking-tight text-neutral-950">
          {formatCurrency(product.price)}
        </p>
      </div>
    </button>
  );
}
