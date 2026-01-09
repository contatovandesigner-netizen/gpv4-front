// src/lib/rbac.ts
// Núcleo RBAC do GPV4-FRONT (fonte: users_profile + role_assignments)
// Regra: tudo começa NEGADO (default deny). UI decide com base em roles ACTIVE.

export type GpRole =
  | "CIO"
  | "CIO_ADJ"
  | "COORD_GERAL"
  | "COORD_TERRITORIO"
  | "COORD_COMUNICACAO"
  | "COORD_LOGISTICA"
  | "ASSESSOR"
  | "COLABORADOR"
  | "APOIADOR"
  | "ELEITOR";

export type RoleStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";

export type UsersProfile = {
  user_id: string;
  full_name?: string | null;
  phone?: string | null;
  city_name?: string | null;
  created_at?: string | null;
};

export type RoleAssignment = {
  user_id: string;
  role: GpRole;
  status: RoleStatus;
  created_at?: string | null;
};

export type RbacSnapshot = {
  profile: UsersProfile | null;
  roles: RoleAssignment[];
};

export const ADMIN_ROLES: readonly GpRole[] = ["CIO", "CIO_ADJ"] as const;

export function isActiveRole(r: RoleAssignment): boolean {
  return r.status === "ACTIVE";
}

export function getActiveRoles(roles: RoleAssignment[]): GpRole[] {
  return roles.filter(isActiveRole).map((r) => r.role);
}

export function hasRole(roles: RoleAssignment[], role: GpRole): boolean {
  return roles.some((r) => r.role === role && r.status === "ACTIVE");
}

export function hasAnyRole(
  roles: RoleAssignment[],
  allowed: readonly GpRole[]
): boolean {
  return roles.some((r) => r.status === "ACTIVE" && allowed.includes(r.role));
}

export function isAdmin(roles: RoleAssignment[]): boolean {
  return hasAnyRole(roles, ADMIN_ROLES);
}

/**
 * Default deny: sem role ACTIVE não acessa módulos restritos.
 * Por enquanto, Dashboard operacional mínimo: qualquer role ACTIVE entra.
 */
export function canAccessDashboard(roles: RoleAssignment[]): boolean {
  return roles.some((r) => r.status === "ACTIVE");
}
