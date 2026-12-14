import { ChevronDown } from "lucide-react";

export function DropdownMenu({
  trigger,
  items,
  label = "Menu",
  align = "right",
}) {
  return (
    <details className="relative">
      <summary
        aria-label={label}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-patawi-deep/20 bg-white px-3 text-sm font-semibold text-patawi-text hover:bg-patawi-warm [&::-webkit-details-marker]:hidden"
      >
        {trigger}
        <ChevronDown aria-hidden="true" className="size-4" />
      </summary>
      <div
        className={`absolute top-[calc(100%+0.5rem)] z-40 min-w-48 rounded-lg border border-patawi-deep/15 bg-white p-2 shadow-lg ${align === "left" ? "left-0" : "right-0"}`}
      >
        {items.map((item) =>
          item.href ? (
            <a
              key={item.key ?? item.href}
              href={item.href}
              className="block rounded-md px-3 py-2 text-sm text-patawi-text hover:bg-patawi-warm"
            >
              {item.label}
            </a>
          ) : (
            <span
              key={item.key}
              className="block px-3 py-2 text-sm text-patawi-muted"
            >
              {item.label}
            </span>
          ),
        )}
      </div>
    </details>
  );
}
