import {
  FileClock,
  Printer,
  Save,
  ShoppingCart,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { CartItem } from "@/components/pos/cart-item";
import { OrderSummary } from "@/components/pos/order-summary";
import { TableGrid } from "@/components/pos/table-grid";
import { formatCurrency } from "@/lib/utils/format";

export function OrderPanel({
  cart,
  customers,
  tables,
  customerId,
  setCustomerId,
  orderType,
  setOrderType,
  tableId,
  setTableId,
  discountType,
  setDiscountType,
  discountValue,
  setDiscountValue,
  onQuantityChange,
  onRemove,
  onNoteChange,
  subtotal,
  discountAmount,
  taxAmount,
  serviceChargeAmount,
  grandTotal,
  onSaveBill,
  onPrint,
  onCharge,
  saving,
  onOpenSavedBills,
}) {
  return (
    <aside className="flex min-h-[calc(100vh-7rem)] flex-col rounded-xl border border-patawi-deep/15 bg-white">
      <div className="border-b border-patawi-deep/15 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-patawi-text">
            Pesanan
          </h2>
          <span className="rounded-full bg-patawi-sage px-3 py-1 text-xs font-semibold text-patawi-deep">
            {cart.length} item
          </span>
        </div>
        <div className="mt-4 grid gap-3">
          <Select
            id="pos-customer"
            label="Customer"
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
          >
            <option value="walk-in">Walk-in Customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={orderType === "DINE_IN" ? "primary" : "secondary"}
              onClick={() => setOrderType("DINE_IN")}
            >
              Dine In
            </Button>
            <Button
              variant={orderType === "TAKE_AWAY" ? "primary" : "secondary"}
              onClick={() => setOrderType("TAKE_AWAY")}
            >
              Take Away
            </Button>
          </div>
          {orderType === "DINE_IN" ? (
            <TableGrid
              tables={tables}
              selectedId={tableId}
              onSelect={setTableId}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Select
              id="pos-discount-type"
              label="Diskon"
              value={discountType}
              onChange={(event) => setDiscountType(event.target.value)}
            >
              <option value="">Tanpa diskon</option>
              <option value="PERCENTAGE">Persentase</option>
              <option value="FIXED">Nominal</option>
            </Select>
            <Input
              id="pos-discount-value"
              label="Nilai"
              type="number"
              min="0"
              step="0.01"
              value={discountValue}
              onChange={(event) => setDiscountValue(event.target.value)}
              disabled={!discountType}
            />
          </div>
        </div>
      </div>

      <div className="scrollbar-subtle flex-1 overflow-y-auto px-5">
        {cart.length === 0 ? (
          <div className="flex min-h-52 flex-col items-center justify-center text-center">
            <ShoppingCart
              aria-hidden="true"
              className="mb-3 size-8 text-patawi-muted"
            />
            <p className="text-sm font-semibold text-patawi-text">
              Cart masih kosong
            </p>
            <p className="mt-1 text-xs text-patawi-muted">
              Pilih produk dari katalog.
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <CartItem
              key={item.productId}
              item={item}
              onQuantityChange={onQuantityChange}
              onRemove={onRemove}
              onNoteChange={onNoteChange}
            />
          ))
        )}
      </div>

      <div className="border-t border-patawi-deep/15 p-5">
        <OrderSummary
          subtotal={subtotal}
          discountAmount={discountAmount}
          taxAmount={taxAmount}
          serviceChargeAmount={serviceChargeAmount}
          grandTotal={grandTotal}
        />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            onClick={onOpenSavedBills}
          >
            <FileClock aria-hidden="true" className="mr-2 size-4" />
            Saved Bills
          </Button>
          <Button
            variant="secondary"
            disabled={cart.length === 0 || saving}
            onClick={onSaveBill}
          >
            <Save aria-hidden="true" className="mr-2 size-4" />
            Save Bill
          </Button>
          <Button
            variant="secondary"
            disabled={cart.length === 0}
            onClick={onPrint}
          >
            <Printer aria-hidden="true" className="mr-2 size-4" />
            Print Bill
          </Button>
        </div>
        <Button
          size="lg"
          disabled={cart.length === 0 || saving}
          onClick={onCharge}
          className="mt-3 w-full"
        >
          Charge {grandTotal > 0 ? `- ${formatCurrency(grandTotal)}` : ""}
        </Button>
      </div>
    </aside>
  );
}
