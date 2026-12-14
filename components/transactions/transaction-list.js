export function TransactionList({ transactions = [] }) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-patawi-deep/20 p-8 text-center text-sm text-patawi-muted">
        Belum ada transaksi.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-patawi-deep/15 bg-white">
      {transactions.map((transaction) => (
        <article
          key={transaction.id}
          className="flex items-center justify-between border-b border-patawi-deep/10 px-4 py-3 last:border-b-0"
        >
          <div>
            <p className="font-medium text-patawi-text">
              {transaction.receiptNumber}
            </p>
            <p className="text-xs text-patawi-muted">{transaction.createdAt}</p>
          </div>
          <p className="font-semibold text-patawi-text">
            {new Intl.NumberFormat("id-ID", {
              style: "currency",
              currency: "IDR",
              maximumFractionDigits: 0,
            }).format(transaction.totalAmount)}
          </p>
        </article>
      ))}
    </div>
  );
}
