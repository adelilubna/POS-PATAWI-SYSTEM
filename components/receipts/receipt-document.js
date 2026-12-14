import Image from "next/image";

import { formatCurrency, formatDateTime } from "@/lib/utils/format";

export function ReceiptDocument({
  receipt,
  paperWidth = "80",
  draft = false,
}) {
  const transaction = receipt.transaction;
  const business = receipt.business;
  const payment = transaction.payments?.[0];

  return (
    <article
      className={`receipt-print-host receipt-${paperWidth}`}
      aria-label="Preview struk"
    >
      <div className="receipt-content">
        <header className="receipt-header">
          <Image
            src="/images/patawi-mark.svg"
            alt="PATAWI POS"
            width={240}
            height={72}
            unoptimized
            loading="eager"
            className="receipt-logo"
          />
          <h1>{business.name}</h1>
          {business.address ? <p>{business.address}</p> : null}
          {draft ? <p className="receipt-draft">DRAFT BILL</p> : null}
        </header>

        <section className="receipt-meta">
          <p>
            <span>No. Transaksi</span>
            <strong>{transaction.transactionNumber}</strong>
          </p>
          <p>
            <span>Tanggal</span>
            <strong>{formatDateTime(transaction.paidAt)}</strong>
          </p>
          <p>
            <span>Kasir</span>
            <strong>{transaction.cashierName}</strong>
          </p>
          {transaction.customerName ? (
            <p>
              <span>Pelanggan</span>
              <strong>{transaction.customerName}</strong>
            </p>
          ) : null}
          <p>
            <span>Order</span>
            <strong>
              {transaction.orderType === "DINE_IN"
                ? "DINE IN"
                : "TAKE AWAY"}
            </strong>
          </p>
          {transaction.orderType === "DINE_IN" &&
          transaction.tableNumber ? (
            <p>
              <span>Meja</span>
              <strong>{transaction.tableNumber}</strong>
            </p>
          ) : null}
        </section>

        <section className="receipt-items">
          {transaction.items.map((item) => (
            <div key={item.id} className="receipt-item">
              <p className="receipt-item-name">{item.productName}</p>
              <div className="receipt-item-line">
                <span>
                  {item.quantity} x {formatCurrency(item.unitPrice)}
                </span>
                <strong>{formatCurrency(item.totalPrice)}</strong>
              </div>
            </div>
          ))}
        </section>

        <section className="receipt-totals">
          <p>
            <span>Subtotal</span>
            <strong>{formatCurrency(transaction.subtotal)}</strong>
          </p>
          {transaction.discountAmount > 0 ? (
            <p>
              <span>
                Discount
                {transaction.discountName
                  ? ` (${transaction.discountName})`
                  : ""}
              </span>
              <strong>
                -{formatCurrency(transaction.discountAmount)}
              </strong>
            </p>
          ) : null}
          {transaction.taxAmount > 0 ? (
            <p>
              <span>Tax</span>
              <strong>{formatCurrency(transaction.taxAmount)}</strong>
            </p>
          ) : null}
          {transaction.serviceChargeAmount > 0 ? (
            <p>
              <span>Service charge</span>
              <strong>
                {formatCurrency(transaction.serviceChargeAmount)}
              </strong>
            </p>
          ) : null}
          <p className="receipt-grand-total">
            <span>Grand total</span>
            <strong>{formatCurrency(transaction.totalAmount)}</strong>
          </p>
        </section>

        <section className="receipt-payment">
          <p>
            <span>Payment</span>
            <strong>{payment?.method ?? "-"}</strong>
          </p>
          <p>
            <span>Amount received</span>
            <strong>{formatCurrency(transaction.paidAmount)}</strong>
          </p>
          <p>
            <span>Change</span>
            <strong>{formatCurrency(transaction.changeAmount)}</strong>
          </p>
          {payment?.reference ? (
            <p>
              <span>Reference</span>
              <strong>{payment.reference}</strong>
            </p>
          ) : null}
        </section>

        <footer className="receipt-footer">
          <p>{business.footer}</p>
          <p>PATAWI POS</p>
        </footer>
      </div>
    </article>
  );
}
