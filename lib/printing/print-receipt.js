"use client";

export function printReceipt(paperWidth = "80") {
  const width = paperWidth === "58" ? "58" : "80";

  document.documentElement.dataset.receiptPrintWidth = width;

  const handleAfterPrint = () => {
    delete document.documentElement.dataset.receiptPrintWidth;
    window.removeEventListener("afterprint", handleAfterPrint);
  };

  window.addEventListener("afterprint", handleAfterPrint);
  window.print();
}
