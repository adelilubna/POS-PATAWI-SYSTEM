// Keys are opaque credentials: their prefix does not determine the environment.
const placeholder = /^(?:(?:SB-)?Mid-(?:server|client)-)?(?:REPLACE_ME|CHANGE_ME|YOUR_[A-Z_]+)$/i;

export function isMidtransKeyConfigured(value) {
  return typeof value === "string" && value.trim().length > 0 && !placeholder.test(value.trim());
}
