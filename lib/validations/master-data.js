export function parsePagination(searchParams, defaultPageSize = 10) {
  const page = parsePositiveInteger(searchParams.page, 1);
  const pageSize = parsePositiveInteger(
    searchParams.pageSize,
    defaultPageSize,
  );

  return {
    page,
    pageSize: Math.min(pageSize, 50),
    skip: (page - 1) * Math.min(pageSize, 50),
  };
}

export function parseDecimal(value, fieldName, options = {}) {
  const parsed = Number(value);
  const minimum = options.minimum ?? 0;

  if (
    !isNumericInput(value) ||
    !Number.isFinite(parsed) ||
    parsed < minimum
  ) {
    throw new TypeError(
      `${fieldName} harus berupa angka minimal ${minimum}.`,
    );
  }

  return parsed;
}

export function parseInteger(value, fieldName, options = {}) {
  const parsed = Number(value);
  const minimum = options.minimum ?? 0;

  if (
    !isNumericInput(value) ||
    !Number.isSafeInteger(parsed) ||
    parsed < minimum
  ) {
    throw new TypeError(
      `${fieldName} harus berupa bilangan bulat minimal ${minimum}.`,
    );
  }

  return parsed;
}

export function parseRequiredString(value, fieldName, maxLength = 191) {
  const parsed =
    typeof value === "string" ? value.trim() : "";

  if (!parsed) {
    throw new TypeError(`${fieldName} wajib diisi.`);
  }

  if (parsed.length > maxLength) {
    throw new TypeError(
      `${fieldName} maksimal ${maxLength} karakter.`,
    );
  }

  return parsed;
}

export function parseOptionalString(value, maxLength = 191) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new TypeError("Nilai teks tidak valid.");
  }

  const parsed = value.trim();

  if (parsed.length > maxLength) {
    throw new TypeError(`Teks maksimal ${maxLength} karakter.`);
  }

  return parsed || null;
}

export function parseOptionalEmail(value) {
  const parsed = parseOptionalString(value, 191);

  if (parsed && !parsed.includes("@")) {
    throw new TypeError("Email tidak valid.");
  }

  return parsed;
}

export function parseBoolean(value, fallback = false) {
  if (typeof value === "boolean") {
    return value;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return fallback;
}

export function parseSearch(searchParams) {
  const search =
    typeof searchParams.search === "string"
      ? searchParams.search.trim()
      : "";

  return search.slice(0, 191);
}

export function parseBooleanFilter(value) {
  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return undefined;
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number(value);

  if (!isNumericInput(value) || !Number.isSafeInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function isNumericInput(value) {
  return (
    typeof value === "number" ||
    (typeof value === "string" && value.trim() !== "")
  );
}
