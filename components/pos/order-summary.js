import { formatCurrency } from "@/lib/utils/format";

export function OrderSummary({
  subtotal,
  discountAmount,
  taxAmount,
  serviceChargeAmount,
  grandTotal,
}) {
  return (
    <dl className="space-y-3 border-t border-patawi-deep/15 pt-4">
      <div className="flex justify-between text-sm">
        <dt className="text-patawi-muted">Subtotal</dt>
        <dd className="font-medium">{formatCurrency(subtotal)}</dd>
      </div>
      <div className="flex justify-between text-sm">
        <dt className="text-patawi-muted">Diskon</dt>
        <dd className="font-medium">
          -{formatCurrency(discountAmount)}
        </dd>
      </div>
      {taxAmount > 0 ? (
        <div className="flex justify-between text-sm">
          <dt className="text-patawi-muted">Pajak</dt>
          <dd className="font-medium">{formatCurrency(taxAmount)}</dd>
        </div>
      ) : null}
      {serviceChargeAmount > 0 ? (
        <div className="flex justify-between text-sm">
          <dt className="text-patawi-muted">Service charge</dt>
          <dd className="font-medium">
            {formatCurrency(serviceChargeAmount)}
          </dd>
        </div>
      ) : null}
      <div className="flex justify-between border-t border-patawi-deep/15 pt-4 text-lg">
        <dt className="font-semibold text-patawi-text">Grand Total</dt>
        <dd className="font-semibold text-patawi-deep">
          {formatCurrency(grandTotal)}
        </dd>
      </div>
    </dl>
  );
}
