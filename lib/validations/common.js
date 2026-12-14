export function requiredString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TypeError(`${fieldName} wajib diisi.`);
  }

  return value.trim();
}

export function parsePositiveInteger(value, fieldName) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new TypeError(`${fieldName} harus berupa bilangan bulat positif.`);
  }

  return parsed;
}
