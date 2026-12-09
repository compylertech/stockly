// Managers and admins can perform management actions (create/edit);
// regular users are view-only.
const MANAGER_ROLES = new Set(["AUTH_MANAGER", "ADMIN"]);

export function isManagerRole(role?: string | null): boolean {
  return !!role && MANAGER_ROLES.has(role.toUpperCase());
}

// External organization clients (portal users). They can view their tickets but
// not perform staff-only actions (reassign, resolve) or see internal notes.
export function isClientUser(role?: string | null): boolean {
  return role?.toUpperCase() === "CRM_CLIENT_USER";
}

const ADDTECH_EMAIL_DOMAIN = "addtechgh.com";

// Simple email-domain check for AddTech-internal-only UI (e.g. the ATM-support
// Bank/Bank Branch columns) — not a tenant/org id check, just the "@" domain.
export function isAddTechUser(email?: string | null): boolean {
  const domain = email?.split("@")[1]?.toLowerCase();
  return domain === ADDTECH_EMAIL_DOMAIN;
}
