export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}) {
  return (
    <article className="border-b border-patawi-deep/15 pb-5 sm:border-b-0 sm:border-r sm:last:border-r-0 sm:pr-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-patawi-muted">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-patawi-text">
            {value}
          </p>
          {detail ? (
            <p className="mt-2 text-xs text-patawi-muted">{detail}</p>
          ) : null}
        </div>
        {Icon ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-patawi-sage text-patawi-deep">
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
      </div>
    </article>
  );
}
