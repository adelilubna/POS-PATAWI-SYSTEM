import { Minus, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils/format";

export function CartItem({ item, onQuantityChange, onRemove, onNoteChange }) {
  return (
    <article className="border-b border-neutral-100 py-2.5 last:border-b-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <p className="text-xs leading-4 font-medium text-neutral-900">{item.name}</p>
          <p className="mt-1 text-[10px] text-neutral-500">{formatCurrency(item.price)} / item</p>
        </div>
        <button type="button" aria-label={`Hapus ${item.name}`} onClick={() => onRemove(item.productId)} className="grid size-6 place-items-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900">
          <Trash2 aria-hidden="true" className="size-3" />
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center rounded border border-neutral-200">
          <button type="button" aria-label={`Kurangi ${item.name}`} onClick={() => onQuantityChange(item.productId, item.quantity - 1)} className="grid size-7 place-items-center rounded-l hover:bg-neutral-100">
            <Minus aria-hidden="true" className="size-3" />
          </button>
          <span className="min-w-6 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
          <button type="button" aria-label={`Tambah ${item.name}`} onClick={() => onQuantityChange(item.productId, item.quantity + 1)} className="grid size-7 place-items-center rounded-r hover:bg-neutral-100">
            <Plus aria-hidden="true" className="size-3" />
          </button>
        </div>
        <p className="text-xs font-semibold tabular-nums">{formatCurrency(item.price * item.quantity)}</p>
      </div>
      <details className="mt-1.5 text-[10px] text-neutral-500">
        <summary className="w-fit cursor-pointer underline-offset-2 hover:text-black hover:underline">Tambah catatan</summary>
        <div className="pt-2">
          <Input id={`item-note-${item.productId}`} label="Catatan item" value={item.note} onChange={(event) => onNoteChange(item.productId, event.target.value)} placeholder="Contoh: kurang manis" />
        </div>
      </details>
    </article>
  );
}
