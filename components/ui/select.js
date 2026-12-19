import { ChevronDown } from "lucide-react";

export function Select({
  className = "",
  label,
  error,
  hint,
  id,
  children,
  ...props
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="space-y-2">
      {label ? (
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-patawi-text"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`min-h-11 w-full appearance-none rounded-lg border bg-white px-3 pr-9 text-sm text-patawi-text focus:border-patawi-deep focus:ring-2 focus:ring-patawi-sage disabled:bg-patawi-warm ${error ? "border-neutral-800" : "border-patawi-deep/30"} ${className}`}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-patawi-muted"
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs text-neutral-800">
          {error}
        </p>
      ) : null}
      {!error && hint ? (
        <p id={`${id}-hint`} className="text-xs text-patawi-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
