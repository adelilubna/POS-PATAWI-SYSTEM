export function DashboardSection({
  title,
  description,
  action,
  children,
  className = "",
}) {
  return (
    <section className={`border-t border-patawi-deep/15 pt-5 ${className}`}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-patawi-text">{title}</h2>
          {description ? (
            <p className="mt-1 text-sm text-patawi-muted">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
