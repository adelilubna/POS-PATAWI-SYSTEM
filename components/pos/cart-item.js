import { Minus, Plus, Trash2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils/format";

export function CartItem({
  item,
  onQuantityChange,
  onRemove,
  onNoteChange,
}) {
  return (
    <article className="border-b border-patawi-deep/10 py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-patawi-text">{item.name}</p>
          <p className="mt-1 text-xs text-patawi-muted">
            {formatCurrency(item.price)} / item
          </p>
        </div>
        <button
          type="button"
          aria-label={`Hapus ${item.name}`}
          onClick={() => onRemove(item.productId)}
          className="rounded-lg p-2 text-patawi-muted hover:bg-red-50 hover:text-red-700"
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center rounded-lg border border-patawi-deep/20">
          <button
            type="button"
            aria-label={`Kurangi ${item.name}`}
            onClick={() =>
              onQuantityChange(item.productId, item.quantity - 1)
            }
            className="grid size-10 place-items-center text-patawi-deep hover:bg-patawi-sage"
          >
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <span className="min-w-10 text-center text-sm font-semibold">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label={`Tambah ${item.name}`}
            onClick={() =>
              onQuantityChange(item.productId, item.quantity + 1)
            }
            className="grid size-10 place-items-center text-patawi-deep hover:bg-patawi-sage"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="font-semibold text-patawi-text">
          {formatCurrency(item.price * item.quantity)}
        </p>
      </div>
      <Input
        id={`item-note-${item.productId}`}
        label="Catatan item"
        value={item.note}
        onChange={(event) =>
          onNoteChange(item.productId, event.target.value)
        }
        placeholder="Contoh: kurang manis"
        className="mt-3"
      />
    </article>
  );
}
