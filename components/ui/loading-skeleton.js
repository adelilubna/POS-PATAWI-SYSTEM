export function LoadingSkeleton({ rows = 4, className = "" }) {
  return (
    <div
      role="status"
      aria-label="Memuat konten"
      className={`space-y-3 ${className}`}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-10 animate-pulse rounded-lg bg-patawi-sage/70"
        />
      ))}
      <span className="sr-only">Memuat...</span>
    </div>
  );
}
