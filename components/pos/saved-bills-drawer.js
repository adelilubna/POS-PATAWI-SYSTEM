"use client";

import { RotateCcw, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { formatDateTime } from "@/lib/utils/format";

export function SavedBillsDrawer({
  open,
  onClose,
  bills,
  loading,
  onResume,
  onCancel,
  cancelTarget,
  setCancelTarget,
}) {
  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title="Saved Bills"
        description="Pesanan sementara yang belum dibayar."
      >
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : bills.length === 0 ? (
          <EmptyState
            title="Belum ada Saved Bill"
            description="Pesanan yang disimpan akan muncul di sini."
          />
        ) : (
          <div className="divide-y divide-patawi-deep/10">
            {bills.map((bill) => (
              <article key={bill.id} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-patawi-text">
                      {bill.billNumber}
                    </p>
                    <p className="mt-1 text-xs text-patawi-muted">
                      {formatDateTime(bill.updatedAt)}
                    </p>
                  </div>
                  <Badge variant="info">{bill.orderType}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-sm text-patawi-muted">
                    {bill.itemCount} item
                    {bill.table?.number
                      ? ` · Meja ${bill.table.number}`
                      : ""}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onResume(bill.id)}
                    >
                      <RotateCcw
                        aria-hidden="true"
                        className="mr-2 size-4"
                      />
                      Buka
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Batalkan ${bill.billNumber}`}
                      onClick={() => setCancelTarget(bill)}
                    >
                      <Trash2
                        aria-hidden="true"
                        className="size-4"
                      />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={onCancel}
        title="Batalkan Saved Bill?"
        description={
          cancelTarget
            ? `${cancelTarget.billNumber} akan dibatalkan dan tidak dapat dilanjutkan.`
            : ""
        }
        confirmLabel="Batalkan"
        destructive
      />
    </>
  );
}
