"use client";

import { useState } from "react";

import { ReceiptDocument } from "@/components/receipts/receipt-document";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { printReceipt } from "@/lib/printing/print-receipt";

export function ReceiptPreview({
  open,
  onClose,
  receipt,
  defaultWidth = "80",
}) {
  const [paperWidth, setPaperWidth] = useState(defaultWidth);

  if (!receipt) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Preview Struk"
      description="Pilih ukuran kertas thermal, lalu cetak struk."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          <Button onClick={() => printReceipt(paperWidth)}>
            Cetak Struk
          </Button>
        </>
      }
    >
      <style media="print">{`
        @page {
          size: ${paperWidth === "58" ? "58" : "80"}mm 297mm;
          margin: ${paperWidth === "58" ? "2" : "3"}mm;
        }
      `}</style>
      <div className="space-y-5">
        <Select
          id="receipt-paper-width"
          label="Ukuran printer"
          value={paperWidth}
          onChange={(event) => setPaperWidth(event.target.value)}
        >
          <option value="80">80mm (default)</option>
          <option value="58">58mm</option>
        </Select>
        <div className="overflow-auto rounded-lg bg-patawi-warm p-5">
          <div className="mx-auto w-fit bg-white shadow-sm">
            <ReceiptDocument
              receipt={receipt}
              paperWidth={paperWidth}
              draft={receipt.draft}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
