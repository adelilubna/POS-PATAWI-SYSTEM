export function parseDashboardDateRange(searchParams = {}) {
  const today = new Date();
  const defaultEnd = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  const defaultStart = new Date(defaultEnd);

  const from = typeof searchParams.from === "string"
    ? searchParams.from
    : "";
  const to = typeof searchParams.to === "string"
    ? searchParams.to
    : "";

  const parsedStart = parseDateOnly(from);
  const parsedEnd = parseDateOnly(to);
  const invalidInput =
    (from !== "" && !parsedStart) || (to !== "" && !parsedEnd);
  const start = parsedStart ?? defaultStart;
  const end = parsedEnd ?? defaultEnd;
  const endExclusive = new Date(end);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  if (
    invalidInput ||
    start > end ||
    endExclusive - start > 366 * 24 * 60 * 60 * 1000
  ) {
    return {
      start: defaultStart,
      endExclusive: new Date(defaultEnd.getTime() + 24 * 60 * 60 * 1000),
      from: formatDateOnly(defaultStart),
      to: formatDateOnly(defaultEnd),
      invalid: true,
    };
  }

  return {
    start,
    endExclusive,
    from: formatDateOnly(start),
    to: formatDateOnly(end),
    invalid: false,
  };
}

function parseDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime()) || formatDateOnly(date) !== value) {
    return null;
  }

  return date;
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}
