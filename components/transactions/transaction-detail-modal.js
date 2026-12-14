import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

export function TransactionDetailModal({
  open,
  onClose,
  transaction,
}) {
  if (!transaction) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Transaksi ${transaction.transactionNumber}`}
      description="Detail transaksi sumber laporan."
      size="lg"
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs text-patawi-muted">Waktu</p>
            <p className="mt-1 font-semibold">
              {formatDateTime(transaction.paidAt ?? transaction.createdAt)}
            </p>
          </div>
          <div>
            <p className="text-xs text-patawi-muted">Kasir</p>
            <p className="mt-1 font-semibold">{transaction.cashierName}</p>
          </div>
          <div>
            <p className="text-xs text-patawi-muted">Pelanggan</p>
            <p className="mt-1 font-semibold">
              {transaction.customer?.name ?? "Walk-in"}
            </p>
          </div>
          <div>
            <p className="text-xs text-patawi-muted">Order</p>
            <p className="mt-1 font-semibold">
              {transaction.orderType === "DINE_IN"
                ? `Dine In · Meja ${transaction.tableNumber ?? "-"}`
                : "Take Away"}
            </p>
          </div>
        </div>

        <div className="border-t border-patawi-deep/15 pt-4">
          <h3 className="font-semibold">Item</h3>
          <div className="mt-3 divide-y divide-patawi-deep/10">
            {transaction.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 py-3"
              >
                <div>
                  <p className="font-medium">{item.productName}</p>
                  <p className="mt-1 text-xs text-patawi-muted">
                    {item.quantity} x {formatCurrency(item.unitPrice)}
                  </p>
                  {item.note ? (
                    <p className="mt-1 text-xs text-patawi-muted">
                      Catatan: {item.note}
                    </p>
                  ) : null}
                </div>
                <p className="font-semibold">
                  {formatCurrency(item.totalPrice)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <dl className="space-y-2 border-t border-patawi-deep/15 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-patawi-muted">Subtotal</dt>
            <dd>{formatCurrency(transaction.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-patawi-muted">Discount</dt>
            <dd>-{formatCurrency(transaction.discountAmount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-patawi-muted">Tax</dt>
            <dd>{formatCurrency(transaction.taxAmount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-patawi-muted">Service charge</dt>
            <dd>
              {formatCurrency(transaction.serviceChargeAmount)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-patawi-deep/15 pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatCurrency(transaction.totalAmount)}</dd>
          </div>
        </dl>

        <div className="border-t border-patawi-deep/15 pt-4">
          <h3 className="font-semibold">Pembayaran</h3>
          <div className="mt-3 space-y-2">
            {transaction.payments.map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between gap-3"
              >
                <div>
                  <Badge
                    variant={
                      payment.status === "CONFIRMED"
                        ? "success"
                        : "warning"
                    }
                  >
                    {payment.method} · {payment.status}
                  </Badge>
                  {payment.reference ? (
                    <p className="mt-1 text-xs text-patawi-muted">
                      Ref: {payment.reference}
                    </p>
                  ) : null}
                </div>
                <p className="font-semibold">
                  {formatCurrency(payment.amount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
