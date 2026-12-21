export function parsePagination(searchParams, defaultPageSize = 10) {
  const page = parsePositiveInteger(searchParams.page, 1);
  const pageSize = parsePositiveInteger(
    searchParams.pageSize,
    defaultPageSize,
  );

  const size = Math.min(pageSize, 50);
  const skip = (page - 1) * size;
  if (!Number.isSafeInteger(skip) || skip > 2147483647) {
    throw new TypeError("Nomor halaman di luar batas.");
  }
  return { page, pageSize: size, skip };
}

export function parseDecimal(value, fieldName, options = {}) {
  const parsed = Number(value);
  const minimum = options.minimum ?? 0;

  if (
    !isNumericInput(value) ||
    !Number.isFinite(parsed) ||
    parsed > (options.maximum ?? 9999999999.99) ||
    Number(parsed.toFixed(2)) !== parsed ||
    parsed < minimum
  ) {
    throw new TypeError(
      `${fieldName} harus berupa angka minimal ${minimum}, maksimal ${options.maximum ?? 9999999999.99}, dengan maksimal dua angka desimal.`,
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
    parsed > (options.maximum ?? 2147483647) ||
    parsed < minimum
  ) {
    throw new TypeError(
      `${fieldName} harus berupa bilangan bulat antara ${minimum} dan ${options.maximum ?? 2147483647}.`,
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

  if (parsed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed)) {
    throw new TypeError("Email tidak valid.");
  }

  return parsed;
}

export function parseBoolean(value, fallback = false) {
  if (value === undefined) return fallback;
  if (typeof value === "boolean") {
    return value;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new TypeError("Nilai status harus true atau false.");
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
