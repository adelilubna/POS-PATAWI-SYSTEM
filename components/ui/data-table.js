export function DataTable({
  columns,
  rows,
  rowKey,
  emptyMessage = "Tidak ada data.",
}) {
  if (rows.length === 0) {
    return (
      <div className="border-y border-patawi-deep/15 px-4 py-10 text-center text-sm text-patawi-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-patawi-deep/15">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-patawi-muted"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-patawi-deep/10 last:border-b-0 transition-colors hover:bg-patawi-sage/40 focus-within:bg-patawi-sage/40"
            >
              {columns.map((column) => (
                <td key={column.key} className="px-4 py-3 text-patawi-text">
                  {column.render
                    ? column.render(row[column.key], row)
                    : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
