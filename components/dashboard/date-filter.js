export function DashboardDateFilter({ from, to, invalid }) {
  return (
    <form
      method="get"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <div>
        <label
          htmlFor="dashboard-from"
          className="mb-2 block text-xs font-semibold text-patawi-muted"
        >
          Dari tanggal
        </label>
        <input
          id="dashboard-from"
          name="from"
          type="date"
          defaultValue={from}
          className="min-h-11 rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm text-patawi-text"
        />
      </div>
      <div>
        <label
          htmlFor="dashboard-to"
          className="mb-2 block text-xs font-semibold text-patawi-muted"
        >
          Sampai tanggal
        </label>
        <input
          id="dashboard-to"
          name="to"
          type="date"
          defaultValue={to}
          className="min-h-11 rounded-lg border border-patawi-deep/30 bg-white px-3 text-sm text-patawi-text"
        />
      </div>
      <button
        type="submit"
        className="min-h-11 rounded-lg bg-patawi-deep px-4 text-sm font-semibold text-white hover:bg-patawi-forest"
      >
        Terapkan
      </button>
      {invalid ? (
        <p role="alert" className="text-xs text-neutral-800">
          Rentang tanggal tidak valid. Menampilkan hari ini.
        </p>
      ) : null}
    </form>
  );
}
