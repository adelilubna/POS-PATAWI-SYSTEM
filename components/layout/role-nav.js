"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function RoleNav({ navigation }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-2">
      {navigation.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-patawi-deep text-white"
                : "text-patawi-warm hover:bg-patawi-deep/80"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
