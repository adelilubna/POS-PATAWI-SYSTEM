import { Check, Info, TriangleAlert } from "lucide-react";

const variants = {
  neutral: { className: "border-neutral-200 bg-neutral-100 text-neutral-700" },
  success: { className: "border-neutral-900 bg-neutral-900 text-white", icon: Check },
  warning: { className: "border-dashed border-neutral-500 bg-white text-neutral-800", icon: TriangleAlert },
  danger: { className: "border-neutral-900 bg-neutral-100 text-neutral-950", icon: TriangleAlert },
  info: { className: "border-neutral-300 bg-white text-neutral-700", icon: Info },
};

export function Badge({
  children,
  className = "",
  variant = "neutral",
}) {
  const appearance = variants[variant] ?? variants.neutral;
  const Icon = appearance.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${appearance.className} ${className}`}
    >
      {Icon ? <Icon aria-hidden="true" className="size-3 shrink-0" /> : null}
      {children}
    </span>
  );
}
