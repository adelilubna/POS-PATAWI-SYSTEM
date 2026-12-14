export function EmptyState({
  title,
  description,
  action,
  icon: Icon,
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center border-y border-patawi-deep/15 px-6 py-10 text-center">
      {Icon ? (
        <Icon aria-hidden="true" className="mb-4 size-8 text-patawi-muted" />
      ) : null}
      <h3 className="text-base font-semibold text-patawi-text">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-md text-sm text-patawi-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
