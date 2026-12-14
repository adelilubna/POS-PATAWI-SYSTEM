export function Pagination({
  page,
  totalPages,
  onPageChange,
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex items-center justify-between gap-3 border-t border-patawi-deep/15 pt-4"
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="min-h-10 rounded-lg border border-patawi-deep/20 px-3 text-sm font-semibold text-patawi-deep disabled:cursor-not-allowed disabled:opacity-40"
      >
        Sebelumnya
      </button>
      <span className="text-sm text-patawi-muted">
        Halaman {page} dari {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="min-h-10 rounded-lg border border-patawi-deep/20 px-3 text-sm font-semibold text-patawi-deep disabled:cursor-not-allowed disabled:opacity-40"
      >
        Berikutnya
      </button>
    </nav>
  );
}
