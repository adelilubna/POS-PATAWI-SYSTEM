import { Search } from "lucide-react";

export function SearchField({ className = "", label = "Cari", ...props }) {
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={props.id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-patawi-muted"
      />
      <input
        type="search"
        className="min-h-11 w-full rounded-lg border border-patawi-deep/30 bg-white pl-10 pr-3 text-sm text-patawi-text placeholder:text-patawi-muted focus:border-patawi-deep focus:ring-2 focus:ring-patawi-sage"
        {...props}
      />
    </div>
  );
}
