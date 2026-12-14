export const USER_ROLES = Object.freeze({
  OWNER: "OWNER",
  CASHIER: "KASIR",
});

export function isAllowedRole(role, allowedRoles) {
  return allowedRoles.includes(role);
}

export function getRoleHomePath(role) {
  if (role === USER_ROLES.OWNER) {
    return "/owner/dashboard";
  }

  if (role === USER_ROLES.CASHIER) {
    return "/cashier/dashboard";
  }

  return "/login";
}
