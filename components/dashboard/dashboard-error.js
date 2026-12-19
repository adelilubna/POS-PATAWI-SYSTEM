"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function DashboardError({ reset }) {
  return (
    <section className="flex min-h-96 flex-col items-center justify-center text-center">
      <AlertTriangle
        aria-hidden="true"
        className="mb-4 size-9 text-neutral-800"
      />
      <h1 className="text-xl font-semibold text-patawi-text">
        Dashboard tidak dapat dimuat
      </h1>
      <p className="mt-2 max-w-md text-sm text-patawi-muted">
        Terjadi kesalahan saat mengambil data. Silakan coba lagi.
      </p>
      <Button className="mt-5" onClick={() => reset()}>
        Coba lagi
      </Button>
    </section>
  );
}
