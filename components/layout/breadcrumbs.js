"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const labels = {
  owner: "Owner",
  cashier: "Kasir",
  dashboard: "Dashboard",
  pos: "POS",
  products: "Produk",
  inventory: "Inventori",
  cashiers: "Kasir",
  reports: "Laporan",
  settings: "Pengaturan",
  history: "Riwayat",
};

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm">
      {segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join("/")}`;
        const label = labels[segment] ?? segment;
        const isLast = index === segments.length - 1;

        return (
          <span key={href} className="flex items-center gap-1">
            {index > 0 ? (
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-patawi-muted"
              />
            ) : null}
            {isLast ? (
              <span aria-current="page" className="font-semibold text-patawi-text">
                {label}
              </span>
            ) : (
              <Link
                href={href}
                className="text-patawi-muted hover:text-patawi-deep"
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
