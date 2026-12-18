export const ROLES = ["gerant", "employe", "comptable"] as const;

export type Role = (typeof ROLES)[number];

const EVERYONE = ROLES;

/** Matrice des droits (annexe C du cahier des charges). */
const PERMISSIONS = {
  "business:read": EVERYONE,
  "business:manage": ["gerant"],
  "shops:read": EVERYONE,
  "users:manage": ["gerant"],
  "catalogue:read": EVERYONE,
  "catalogue:manage": ["gerant"],
  "sales:create": ["gerant", "employe"],
  "sales:refund": ["gerant"],
  "customers:manage": ["gerant", "employe"],
  "stock:manage": ["gerant", "employe"],
  "documents:create": EVERYONE,
  "credit-notes:create": ["gerant", "comptable"],
  "appointments:manage": ["gerant", "employe"],
  "stats:read": ["gerant", "comptable"],
  "exports:read": ["gerant", "comptable"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const hasPermission = (role: Role, permission: Permission): boolean =>
  (PERMISSIONS[permission] as readonly Role[]).includes(role);
