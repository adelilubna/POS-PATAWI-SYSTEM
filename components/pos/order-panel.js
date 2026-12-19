import { CreditCard, FileClock, Printer, ReceiptText, Save, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CartItem } from "@/components/pos/cart-item";
import { OrderSummary } from "@/components/pos/order-summary";
import { formatCurrency } from "@/lib/utils/format";
import styles from "@/components/pos/pos-workspace.module.css";

export function OrderPanel({
  cart, tables, customerName, setCustomerName, paymentMethod, setPaymentMethod,
  orderType, setOrderType, tableId, setTableId, discountType, setDiscountType,
  discountValue, setDiscountValue, onQuantityChange, onRemove, onNoteChange,
  subtotal, discountAmount, taxAmount, serviceChargeAmount, grandTotal,
  onSaveBill, onPrint, onCharge, saving, onOpenSavedBills, onClear,
}) {
  return (
    <aside aria-label="Billing" className={styles.orderPanel}>
      <div className={styles.orderHeader}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><ReceiptText aria-hidden="true" className="size-4" /> Billing</h2>
          <div className="flex items-center gap-2">
            <span className="rounded bg-neutral-100 px-2 py-1 text-[10px] font-medium text-neutral-600">{cart.length} item</span>
            <button type="button" onClick={onOpenSavedBills} className="inline-flex min-h-7 items-center gap-1 rounded px-1.5 text-[10px] text-neutral-500 hover:bg-neutral-100 hover:text-black">
              <FileClock aria-hidden="true" className="size-3" /> Saved Bills
            </button>
          </div>
        </div>
        <Input id="pos-customer-name" label="Nama Customer" placeholder="Tambah nama customer" value={customerName} maxLength={191} onChange={(event) => setCustomerName(event.target.value)} />
        <div className={"mt-2.5 grid items-end gap-2 " + (orderType === "DINE_IN" ? "grid-cols-2" : "grid-cols-1")}>
        <div className="grid grid-cols-2 gap-1 rounded-md bg-neutral-100 p-1">
          <button type="button" aria-pressed={orderType === "DINE_IN"} onClick={() => setOrderType("DINE_IN")} className={"min-h-8 rounded text-xs font-medium " + (orderType === "DINE_IN" ? "bg-neutral-950 text-white shadow-sm" : "text-neutral-500 hover:bg-neutral-200")}>Dine In</button>
          <button type="button" aria-pressed={orderType === "TAKE_AWAY"} onClick={() => setOrderType("TAKE_AWAY")} className={"min-h-8 rounded text-xs font-medium " + (orderType === "TAKE_AWAY" ? "bg-neutral-950 text-white shadow-sm" : "text-neutral-500 hover:bg-neutral-200")}>Take Away</button>
        </div>
        {orderType === "DINE_IN" ? (
          <div>
            <Select id="pos-table" label="Nomor Meja" value={tableId} onChange={(event) => setTableId(event.target.value)}>
              <option value="">Pilih nomor meja</option>
              {tables.map((table) => (
                <option key={table.id} value={table.id} disabled={table.status !== "AVAILABLE" && table.id !== tableId}>
                  Meja {table.number}{table.status !== "AVAILABLE" && table.id !== tableId ? " - Digunakan" : ""}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        </div>
      </div>

      <div className={styles.orderItems}>
        {cart.length === 0 ? (
          <div className="flex h-full min-h-28 flex-col items-center justify-center gap-1 text-center">
            <ShoppingBag aria-hidden="true" className="mb-1 size-6 text-neutral-300" strokeWidth={1.5} />
            <p className="text-xs font-medium text-neutral-500">Belum ada pesanan</p>
            <p className="text-[10px] text-neutral-400">Pilih menu untuk mulai transaksi.</p>
          </div>
        ) : cart.map((item) => (
          <CartItem key={item.productId} item={item} onQuantityChange={onQuantityChange} onRemove={onRemove} onNoteChange={onNoteChange} />
        ))}
      </div>

      <div className={styles.orderFooter}>
        <div className="mb-2.5 grid grid-cols-2 gap-2">
          <Select id="pos-discount-type" label="Diskon" value={discountType} onChange={(event) => setDiscountType(event.target.value)}>
            <option value="">Tanpa diskon</option>
            <option value="PERCENTAGE">Persentase</option>
            <option value="FIXED">Nominal</option>
          </Select>
          <Input id="pos-discount-value" label="Nilai" type="number" min="0" step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} disabled={!discountType} />
        </div>
        <OrderSummary subtotal={subtotal} discountAmount={discountAmount} taxAmount={taxAmount} serviceChargeAmount={serviceChargeAmount} grandTotal={grandTotal} />
        <div className="mt-2 flex justify-end">
          <button type="button" onClick={onClear} disabled={cart.length === 0 || saving} className="inline-flex min-h-6 items-center gap-1 text-[10px] text-neutral-500 hover:text-black disabled:cursor-not-allowed disabled:opacity-40">
            <Trash2 aria-hidden="true" className="size-3" /> Clear sale
          </button>
        </div>
        <div className="mt-1">
          <Select id="pos-payment-method" label="Metode pembayaran" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
            <option value="CASH">Cash</option>
            <option value="QRIS">QRIS</option>
          </Select>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" disabled={cart.length === 0 || saving} onClick={onSaveBill}>
            <Save aria-hidden="true" className="mr-1.5 size-3.5" /> Save Bill
          </Button>
          <Button size="sm" variant="secondary" disabled={cart.length === 0 || saving} onClick={onPrint}>
            <Printer aria-hidden="true" className="mr-1.5 size-3.5" /> Print Bill
          </Button>
        </div>
        <Button size="lg" disabled={cart.length === 0 || saving} onClick={onCharge} className="mt-2 flex w-full justify-between gap-2">
          <span className="inline-flex items-center gap-2"><CreditCard aria-hidden="true" className="size-4" />{saving ? "Memproses..." : "Charge"}</span>
          <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
        </Button>
      </div>
    </aside>
  );
}
