export function Input({
  className = "",
  label,
  error,
  hint,
  id,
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
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`min-h-11 w-full rounded-lg border bg-white px-3 text-sm text-patawi-text placeholder:text-patawi-muted focus:border-patawi-deep focus:ring-2 focus:ring-patawi-sage disabled:bg-patawi-warm disabled:text-patawi-muted ${error ? "border-neutral-800" : "border-patawi-deep/30"} ${className}`}
        {...props}
      />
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
