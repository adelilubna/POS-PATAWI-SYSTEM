import { formatCurrency } from "@/lib/utils/format";

export function OrderSummary({ subtotal, discountAmount, taxAmount, serviceChargeAmount, grandTotal }) {
  return (
    <dl className="space-y-1.5 text-xs">
      <div className="flex justify-between gap-3">
        <dt className="text-neutral-500">Subtotal</dt>
        <dd className="font-medium tabular-nums">{formatCurrency(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-neutral-500">Diskon</dt>
        <dd className="font-medium tabular-nums">-{formatCurrency(discountAmount)}</dd>
      </div>
      {taxAmount > 0 ? <div className="flex justify-between gap-3"><dt className="text-neutral-500">Pajak</dt><dd>{formatCurrency(taxAmount)}</dd></div> : null}
      {serviceChargeAmount > 0 ? <div className="flex justify-between gap-3"><dt className="text-neutral-500">Service charge</dt><dd>{formatCurrency(serviceChargeAmount)}</dd></div> : null}
      <div className="flex justify-between gap-3 border-t border-neutral-200 pt-2 text-sm font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatCurrency(grandTotal)}</dd>
      </div>
    </dl>
  );
}
