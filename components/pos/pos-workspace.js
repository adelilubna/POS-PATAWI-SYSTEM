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
import { MidtransPayments } from "@/components/pos/midtrans-payments";
import { ProductGrid } from "@/components/pos/product-grid";
import { ProductSearch } from "@/components/pos/product-search";
import { ReceiptPreview } from "@/components/receipts/receipt-preview";
import { SavedBillsDrawer } from "@/components/pos/saved-bills-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import styles from "@/components/pos/pos-workspace.module.css";
import { Modal } from "@/components/ui/modal";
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
  const [customerName, setCustomerName] = useState("");
  const [qrisPayment, setQrisPayment] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState("walk-in");
  const [orderType, setOrderType] = useState("DINE_IN");
  const [tableId, setTableId] = useState("");
  const [discountType, setDiscountType] = useState("");
  const [discountValue, setDiscountValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const hasCatalog = useRef(false);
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

  const [idempotencyKey, setIdempotencyKey] = useState(null);
  const [successTransaction, setSuccessTransaction] = useState(null);
  const submissionRef = useRef(false);

  const loadPosData = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setLoadError(null); }

    try {
      const catalogResponse = await fetch("/api/pos/catalog", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      const catalogResult = await catalogResponse.json();

      if (!catalogResponse.ok) {
        throw new Error(catalogResult.error);
      }

      setCatalog(catalogResult);
      hasCatalog.current = true;
      setLoadError(null);
    } catch (error) {
      const message = error.name === "TimeoutError" ? "Katalog belum merespons. Periksa koneksi server lalu coba lagi." : error.message || "Katalog belum dapat dimuat.";
      setLoadError(message);
      if (silent && hasCatalog.current) showToast(message, "error");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timeoutId = setTimeout(loadPosData, 0);
    const refresh = () => { if (document.visibilityState === "visible") void loadPosData(true); };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => { clearTimeout(timeoutId); clearInterval(timer); window.removeEventListener("focus", refresh); };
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
        setCustomerName(result.customerName ?? "");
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
          customerName,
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
      setCustomerId("walk-in");
      setCustomerName("");
      setDiscountType("");
      setDiscountValue("");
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

  const completeCheckout = useCallback(async (result, clearCurrent = true) => {
    showToast("Transaksi " + result.transactionNumber + " berhasil dibayar.", "success");
    setSuccessTransaction(result);
    setReceiptData(null);
    setPaymentOpen(false);
    setQrisPayment(null);
    if (clearCurrent) {
      setCart([]);
      setTableId("");
      setDiscountType("");
      setDiscountValue("");
      setCustomerId("walk-in");
      setCustomerName("");
      setSavedBillId(null);
      setIdempotencyKey(null);
    }
    try {
      const response = await fetch("/api/transactions/" + result.id + "/receipt");
      const receipt = await response.json();
      if (!response.ok) throw new Error(receipt.error);
      setReceiptData(receipt);
    } catch (error) {
      showToast("Transaksi berhasil, tetapi struk belum dapat dimuat: " + error.message, "error");
    }
    await loadPosData(true);
  }, [showToast, loadPosData]);

  const handleQrisPaid = useCallback((result) => completeCheckout(result, false), [completeCheckout]);

  function openCharge() {
    if (!cart.length) return;
    if (orderType === "DINE_IN" && !tableId) {
      showToast("Pilih meja untuk Dine In.", "error");
      return;
    }
    if (cart.some((item) => {
      const product = catalog.products.find((entry) => entry.id === item.productId);
      return !product || (product.trackStock && product.stockQuantity < item.quantity);
    })) {
      showToast("Stok berubah. Sesuaikan jumlah pesanan sebelum membayar.", "error");
      return;
    }
    const key = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(key);
    setPaidAmount("");
    if (paymentMethod === "QRIS") void checkout(key);
    else setPaymentOpen(true);
  }

  async function checkout(requestKey) {
    if (submissionRef.current) return;
    submissionRef.current = true;
    setSaving(true);
    try {
      const response = await fetch(paymentMethod === "QRIS" ? "/api/payments/midtrans" : "/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: typeof requestKey === "string" ? requestKey : idempotencyKey,
          savedBillId, customerId, customerName, tableId, orderType,
          discount: buildDiscount(), items: cart, paymentMethod,
          paidAmount: Number(paidAmount),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (paymentMethod === "QRIS" && result.status !== "PAID") {
        if (result.status === "VOIDED") {
          setIdempotencyKey(null);
          setSavedBillId(null);
          throw new Error(result.message || "Pembayaran QRIS ditolak. Periksa key Sandbox.");
        }
        setQrisPayment(result);
        setPaymentOpen(false);
        setCart([]);
        setTableId("");
        setCustomerId("walk-in");
        setCustomerName("");
        setDiscountType("");
        setDiscountValue("");
        setSavedBillId(null);
        setIdempotencyKey(null);
        if (result.message) showToast(result.message, "info");
        await loadPosData(true);
      } else {
        await completeCheckout(result);
      }
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      submissionRef.current = false;
      setSaving(false);
    }
  }

  if (loading) {
    return <div role="status" aria-label="Memuat POS" className="space-y-4"><p className="text-sm text-neutral-500">Memuat menu Patawi...</p><LoadingSkeleton rows={6} /></div>;
  }

  if (loadError && !hasCatalog.current) {
    return (
      <section role="alert" className="rounded-xl border border-neutral-200 bg-white p-8">
        <h1 className="text-lg font-semibold">Menu belum dapat dimuat</h1>
        <p className="mt-2 text-sm text-neutral-500">{loadError}</p>
        <Button className="mt-5" onClick={() => loadPosData()}>Coba lagi</Button>
      </section>
    );
  }

  return (
    <div className={styles.shell}>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-950">Point of Sale</h1>
          <p className="mt-1 text-xs text-neutral-500">Pilih menu, susun pesanan, lalu lanjutkan pembayaran.</p>
        </div>
        <span className="hidden rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[10px] font-medium tracking-wide text-neutral-500 sm:block">PATAWI / POS</span>
      </header>

      <MidtransPayments payment={qrisPayment} onPaid={handleQrisPaid} onStockChanged={loadPosData} />
      <fieldset disabled={saving} className="m-0 min-w-0 border-0 p-0">
      <div className={styles.workspace}>
        <section aria-label="Katalog menu" className={styles.catalog}>
          <div className={styles.catalogHeader}>
            <div className="mb-3"><ProductSearch value={search} onChange={setSearch} /></div>
            <CategoryTabs
              categories={catalog.categories}
              value={categoryId}
              onChange={setCategoryId}
            />

          </div>
          <div className={styles.catalogBody}>
            <ProductGrid products={filteredProducts} onAdd={addProduct} />
          </div>
        </section>

        <div className={styles.billing}>
          <OrderPanel
            cart={cart}
            customerName={customerName}
            setCustomerName={setCustomerName}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            tables={catalog.tables}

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
            onClear={() => { setCart([]); setCustomerName(""); setCustomerId("walk-in"); setTableId(""); setDiscountType(""); setDiscountValue(""); setSavedBillId(null); setIdempotencyKey(null); }}
            onOpenSavedBills={openSavedBills}
            saving={saving}
          />
        </div>
      </div>
      </fieldset>

      <Modal
        open={paymentOpen}
        onClose={() => { if (!saving) setPaymentOpen(false); }}
        title="Proses Pembayaran"
        description={`Grand total ${formatCurrency(grandTotal)}`}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => setPaymentOpen(false)}
            >
              Batal
            </Button>
            <Button
              disabled={saving || !Number.isFinite(Number(paidAmount)) || Number(paidAmount) < grandTotal}
              onClick={checkout}
            >
              {saving ? "Memproses..." : "Bayar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-patawi-muted">Metode pembayaran: Cash</p>
          <Input id="paid-amount" label="Jumlah dibayar" type="number" min="0" step="0.01" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} disabled={saving} />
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
              disabled={!receiptData}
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
