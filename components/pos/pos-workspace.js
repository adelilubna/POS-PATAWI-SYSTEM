"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { CategoryTabs } from "@/components/pos/category-tabs";
import { OrderPanel } from "@/components/pos/order-panel";
import { OrderSummary } from "@/components/pos/order-summary";
import { ProductGrid } from "@/components/pos/product-grid";
import { ProductSearch } from "@/components/pos/product-search";
import { ReceiptPreview } from "@/components/receipts/receipt-preview";
import { SavedBillsDrawer } from "@/components/pos/saved-bills-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils/format";

export function PosWorkspace() {
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState({
    products: [],
    categories: [],
    tables: [],
    settings: {},
  });
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState("walk-in");
  const [orderType, setOrderType] = useState("DINE_IN");
  const [tableId, setTableId] = useState("");
  const [discountType, setDiscountType] = useState("");
  const [discountValue, setDiscountValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paidAmount, setPaidAmount] = useState("");
  const [receiptData, setReceiptData] = useState(null);
  const [receiptPreviewOpen, setReceiptPreviewOpen] = useState(false);
  const [savedBillId, setSavedBillId] = useState(null);
  const [savedBillsOpen, setSavedBillsOpen] = useState(false);
  const [savedBills, setSavedBills] = useState([]);
  const [savedBillsLoading, setSavedBillsLoading] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(null);
  const [successTransaction, setSuccessTransaction] = useState(null);
  const submissionRef = useRef(false);

  const loadPosData = useCallback(async () => {
    setLoading(true);

    try {
      const [catalogResponse, customerResponse] = await Promise.all([
        fetch("/api/pos/catalog"),
        fetch("/api/customers?pageSize=50"),
      ]);
      const [catalogResult, customerResult] = await Promise.all([
        catalogResponse.json(),
        customerResponse.json(),
      ]);

      if (!catalogResponse.ok) {
        throw new Error(catalogResult.error);
      }

      if (!customerResponse.ok) {
        throw new Error(customerResult.error);
      }

      setCatalog(catalogResult);
      setCustomers(
        customerResult.customers.filter(
          (customer) => !customer.isWalkIn,
        ),
      );
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadPosData, 0);
    return () => clearTimeout(timeoutId);
  }, [loadPosData]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return catalog.products.filter((product) => {
      const categoryMatch =
        categoryId === "all" || product.category.id === categoryId;
      const searchMatch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.sku.toLowerCase().includes(normalizedSearch);

      return categoryMatch && searchMatch;
    });
  }, [catalog.products, categoryId, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      ),
    [cart],
  );

  const discountAmount = useMemo(() => {
    const value = Number(discountValue);

    if (!discountType || !Number.isFinite(value) || value <= 0) {
      return 0;
    }

    if (discountType === "PERCENTAGE") {
      return Math.min(subtotal * (value / 100), subtotal);
    }

    return Math.min(value, subtotal);
  }, [discountType, discountValue, subtotal]);

  const taxAmount =
    catalog.settings.taxEnabled
      ? (subtotal - discountAmount) *
        (catalog.settings.taxPercentage / 100)
      : 0;
  const serviceChargeAmount =
    catalog.settings.serviceChargeEnabled
      ? (subtotal - discountAmount) *
        (catalog.settings.serviceChargePercentage / 100)
      : 0;
  const grandTotal =
    subtotal - discountAmount + taxAmount + serviceChargeAmount;

  function addProduct(product) {
    const available =
      !product.trackStock || product.stockQuantity > 0;

    if (!available) {
      showToast("Produk tidak tersedia.", "error");
      return;
    }

    setCart((current) => {
      const existing = current.find(
        (item) => item.productId === product.id,
      );

      if (existing) {
        if (
          product.trackStock &&
          existing.quantity >= product.stockQuantity
        ) {
          showToast("Jumlah melebihi stok tersedia.", "error");
          return current;
        }

        return current.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [
        ...current,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
          note: "",
          trackStock: product.trackStock,
          stockQuantity: product.stockQuantity,
        },
      ];
    });
  }

  function changeQuantity(productId, quantity) {
    if (quantity <= 0) {
      removeProduct(productId);
      return;
    }

    setCart((current) =>
      current.map((item) => {
        if (item.productId !== productId) {
          return item;
        }

        if (
          item.trackStock &&
          quantity > item.stockQuantity
        ) {
          showToast("Jumlah melebihi stok tersedia.", "error");
          return item;
        }

        return { ...item, quantity };
      }),
    );
  }

  function removeProduct(productId) {
    setCart((current) =>
      current.filter((item) => item.productId !== productId),
    );
  }

  function changeNote(productId, note) {
    setCart((current) =>
      current.map((item) =>
        item.productId === productId
          ? { ...item, note }
          : item,
      ),
    );
  }

  function changeOrderType(value) {
    setOrderType(value);

    if (value === "TAKE_AWAY") {
      setTableId("");
    }
  }

  async function loadSavedBills() {
      setSavedBillsLoading(true);

      try {
        const response = await fetch("/api/pos/bills?pageSize=50");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error);
        }

        setSavedBills(result.bills);
      } catch (error) {
        showToast(error.message, "error");
      } finally {
        setSavedBillsLoading(false);
      }
    }

  async function openSavedBills() {
      setSavedBillsOpen(true);
      await loadSavedBills();
    }

  async function resumeSavedBill(billId) {
      try {
        const response = await fetch(`/api/pos/bills/${billId}`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error);
        }

        const productMap = new Map(
          catalog.products.map((product) => [product.id, product]),
        );

        setCart(
          result.items.map((item) => {
            const product = productMap.get(item.productId);

            return {
              productId: item.productId,
              name: item.productName,
              price: item.unitPrice,
              quantity: item.quantity,
              note: item.note ?? "",
              trackStock: product?.trackStock ?? true,
              stockQuantity: product?.stockQuantity ?? 0,
            };
          }),
        );
        setCustomerId(result.customerId ?? "walk-in");
        setOrderType(result.orderType);
        setTableId(result.tableId ?? "");
        setDiscountType(result.discountType ?? "");
        setDiscountValue(
          result.discountType ? String(result.discountValue) : "",
        );
        setSavedBillId(result.id);
        setSavedBillsOpen(false);
        showToast(`Bill ${result.billNumber} dibuka.`, "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    }

  async function cancelSavedBill() {
      try {
        const response = await fetch(
          `/api/pos/bills/${cancelTarget.id}`,
          { method: "DELETE" },
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error);
        }

        showToast("Saved Bill dibatalkan.", "success");
        setCancelTarget(null);
        await loadSavedBills();
      } catch (error) {
        showToast(error.message, "error");
    }
  }

  function buildDiscount() {
    if (!discountType || Number(discountValue) <= 0) {
      return null;
    }

    return {
      name:
        discountType === "PERCENTAGE"
          ? `Diskon ${discountValue}%`
          : "Diskon nominal",
      type: discountType,
      value: Number(discountValue),
      amount: discountAmount,
    };
  }

  async function saveBill() {
    if (orderType === "DINE_IN" && !tableId) {
      showToast("Pilih meja untuk Dine In.", "error");
      return;
    }

    if (submissionRef.current) {
      return;
    }

    submissionRef.current = true;
    setSaving(true);

    try {
      const response = await fetch("/api/pos/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billId: savedBillId,
          customerId,
          tableId,
          orderType,
          discount: buildDiscount(),
          items: cart,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast(`Bill ${result.billNumber} berhasil disimpan.`, "success");
      setSavedBillId(null);
      setCart([]);
      setTableId("");
      loadPosData();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      submissionRef.current = false;
      setSaving(false);
    }
  }

  function printBill() {
    const now = new Date();
    const tableNumber = catalog.tables.find(
      (table) => table.id === tableId,
    )?.number;
    const customerName =
      customers.find((customer) => customer.id === customerId)?.name ??
      null;

    setReceiptData({
      draft: true,
      business: {
        name: catalog.settings.businessName ?? "PATAWI POS",
        address: catalog.settings.businessAddress ?? "",
        footer:
          catalog.settings.receiptFooter ??
          "Terima kasih telah berbelanja.",
      },
      paperWidth: catalog.settings.paperWidth ?? "80",
      transaction: {
        transactionNumber: `DRAFT-${now.getTime()}`,
        cashierName: "Draft",
        orderType,
        paidAt: now,
        customerName,
        tableNumber:
          orderType === "DINE_IN" ? tableNumber ?? null : null,
        subtotal,
        discountName:
          discountType
            ? discountType === "PERCENTAGE"
              ? `Diskon ${discountValue}%`
              : "Diskon nominal"
            : null,
        discountAmount,
        taxAmount,
        serviceChargeAmount,
        totalAmount: grandTotal,
        paidAmount: 0,
        changeAmount: 0,
        items: cart.map((item) => ({
          id: item.productId,
          productName: item.name,
          quantity: item.quantity,
          unitPrice: item.price,
          totalPrice: item.price * item.quantity,
        })),
        payments: [],
      },
    });
    setReceiptPreviewOpen(true);
  }

  function openCharge() {
    if (orderType === "DINE_IN" && !tableId) {
      showToast("Pilih meja untuk Dine In.", "error");
      return;
    }

    setPaidAmount(
      paymentMethod === "CASH"
        ? ""
        : grandTotal.toFixed(2),
    );
    setPaymentConfirmed(false);
    setPaymentReference("");
    setIdempotencyKey(crypto.randomUUID());
    setPaymentOpen(true);
  }

  async function checkout() {
    if (submissionRef.current) {
      return;
    }

    submissionRef.current = true;
    setSaving(true);

    try {
      const paid =
        paymentMethod === "CASH"
          ? Number(paidAmount)
          : grandTotal;
      const response = await fetch("/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          savedBillId,
          customerId,
          tableId,
          orderType,
          discount: buildDiscount(),
          items: cart,
          paymentMethod,
          paymentConfirmed,
          paymentReference,
          paidAmount: paid,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      showToast(
        `Transaksi ${result.transactionNumber} berhasil dibayar.`,
        "success",
      );
      setSuccessTransaction(result);
      try {
        const receiptResponse = await fetch(
          `/api/transactions/${result.id}/receipt`,
        );
        const receiptResult = await receiptResponse.json();

        if (receiptResponse.ok) {
          setReceiptData(receiptResult);
        } else {
          throw new Error(receiptResult.error);
        }
      } catch (receiptError) {
        showToast(
          `Transaksi berhasil, tetapi struk belum dapat dimuat: ${receiptError.message}`,
          "error",
        );
      }
      setPaymentOpen(false);
      setCart([]);
      setTableId("");
      setDiscountType("");
      setDiscountValue("");
      setSavedBillId(null);
      setIdempotencyKey(null);
      setPaymentConfirmed(false);
      setPaymentReference("");
      loadPosData();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      submissionRef.current = false;
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingSkeleton rows={8} />;
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-patawi-deep">PATAWI POS</p>
        <h1 className="mt-1 text-3xl font-semibold text-patawi-text">
          Point of Sale
        </h1>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,65fr)_minmax(360px,35fr)]">
        <section className="min-w-0">
          <div className="sticky top-[4.75rem] z-20 space-y-4 bg-patawi-warm pb-4">
            <ProductSearch value={search} onChange={setSearch} />
            <CategoryTabs
              categories={catalog.categories}
              value={categoryId}
              onChange={setCategoryId}
            />
            <OrderSummary
              subtotal={subtotal}
              discountAmount={discountAmount}
              taxAmount={taxAmount}
              serviceChargeAmount={serviceChargeAmount}
              grandTotal={grandTotal}
            />
          </div>
          <ProductGrid
            products={filteredProducts}
            onAdd={addProduct}
          />
        </section>

        <div className="xl:sticky xl:top-[4.75rem] xl:self-start">
          <OrderPanel
            cart={cart}
            customers={customers}
            tables={catalog.tables}
            customerId={customerId}
            setCustomerId={setCustomerId}
            orderType={orderType}
            setOrderType={changeOrderType}
            tableId={tableId}
            setTableId={setTableId}
            discountType={discountType}
            setDiscountType={setDiscountType}
            discountValue={discountValue}
            setDiscountValue={setDiscountValue}
            onQuantityChange={changeQuantity}
            onRemove={removeProduct}
            onNoteChange={changeNote}
            subtotal={subtotal}
            discountAmount={discountAmount}
            taxAmount={taxAmount}
            serviceChargeAmount={serviceChargeAmount}
            grandTotal={grandTotal}
            onSaveBill={saveBill}
            onPrint={printBill}
            onCharge={openCharge}
            onOpenSavedBills={openSavedBills}
            saving={saving}
          />
        </div>
      </div>

      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Proses Pembayaran"
        description={`Grand total ${formatCurrency(grandTotal)}`}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPaymentOpen(false)}
            >
              Batal
            </Button>
            <Button
              disabled={
                saving ||
                (paymentMethod !== "CASH" &&
                  !paymentConfirmed)
              }
              onClick={checkout}
            >
              {saving ? "Memproses..." : "Bayar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            id="payment-method"
            label="Metode pembayaran"
            value={paymentMethod}
            onChange={(event) => {
              const value = event.target.value;
              setPaymentMethod(value);
              setPaymentConfirmed(false);
              setPaidAmount(
                value === "CASH"
                  ? ""
                  : grandTotal.toFixed(2),
              );
            }}
          >
            <option value="CASH">Cash</option>
            <option value="TRANSFER">Transfer</option>
            <option value="QRIS">QRIS</option>
          </Select>
          <Input
            id="paid-amount"
            label="Jumlah dibayar"
            type="number"
            min="0"
            step="0.01"
            value={paidAmount}
            onChange={(event) => setPaidAmount(event.target.value)}
            disabled={paymentMethod !== "CASH"}
          />
          {paymentMethod !== "CASH" ? (
            <label className="flex min-h-11 items-center gap-3 rounded-lg border border-patawi-deep/20 px-4 text-sm">
              <input
                type="checkbox"
                checked={paymentConfirmed}
                onChange={(event) =>
                  setPaymentConfirmed(event.target.checked)
                }
              />
              Pembayaran {paymentMethod} telah dikonfirmasi
            </label>
          ) : null}
          {paymentMethod !== "CASH" ? (
            <Input
              id="payment-reference"
              label="Nomor referensi"
              value={paymentReference}
              onChange={(event) =>
                setPaymentReference(event.target.value)
              }
              hint="Opsional, tetapi disarankan untuk audit."
            />
          ) : null}
          {paymentMethod === "CASH" &&
          Number(paidAmount) >= grandTotal ? (
            <p className="text-sm text-patawi-deep">
              Kembalian:{" "}
              {formatCurrency(Number(paidAmount) - grandTotal)}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(successTransaction)}
        onClose={() => setSuccessTransaction(null)}
        title="Pembayaran Berhasil"
        description={
          successTransaction
            ? `Transaksi ${successTransaction.transactionNumber}`
            : ""
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setSuccessTransaction(null)}
            >
              Tutup
            </Button>
            <Button
              onClick={() => {
                setSuccessTransaction(null);
                setReceiptPreviewOpen(true);
              }}
            >
              Cetak Struk
            </Button>
          </>
        }
      >
        {successTransaction ? (
          <div className="space-y-2 text-sm">
            <p>
              Total: {formatCurrency(successTransaction.totalAmount)}
            </p>
            <p>
              Kembalian:{" "}
              {formatCurrency(successTransaction.changeAmount)}
            </p>
          </div>
        ) : null}
      </Modal>

      <SavedBillsDrawer
        open={savedBillsOpen}
        onClose={() => setSavedBillsOpen(false)}
        bills={savedBills}
        loading={savedBillsLoading}
        onResume={resumeSavedBill}
        onCancel={cancelSavedBill}
        cancelTarget={cancelTarget}
        setCancelTarget={setCancelTarget}
      />

      <ReceiptPreview
        key={receiptData?.transaction?.transactionNumber ?? "receipt"}
        open={receiptPreviewOpen}
        onClose={() => setReceiptPreviewOpen(false)}
        receipt={receiptData}
        defaultWidth={receiptData?.paperWidth ?? "80"}
      />
    </div>
  );
}
