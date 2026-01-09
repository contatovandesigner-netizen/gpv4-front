// src/lib/rbacGuards.ts
// Guards Oficiais — GPV4-FRONT (RBAC)
// Regra: default deny | considerar apenas roles ACTIVE vindas do snapshot

import type { GpRole } from "./rbac";
import type { RbacSnapshot } from "./rbacLoader";

export type GpModule =
  | "DASHBOARD"
  | "AGENDA"
  | "MATERIAIS"
  | "USUARIOS"
  | "TERRITORIOS"
  | "METAS"
  | "METRICAS"
  | "JURIDICO"
  | "LOGS";

export function hasRole(rbac: RbacSnapshot | null | undefined, role: GpRole): boolean {
  if (!rbac) return false;
  return rbac.roles.includes(role);
}

export function hasAnyRole(rbac: RbacSnapshot | null | undefined, roles: GpRole[]): boolean {
  if (!rbac) return false;
  return roles.some((r) => rbac.roles.includes(r));
}

// Admin estratégico
export function isAdmin(rbac: RbacSnapshot | null | undefined): boolean {
  return hasAnyRole(rbac, ["CIO", "CIO_ADJ"]);
}

// Acesso mínimo (qualquer role ativa)
export function isAuthenticatedWithRole(rbac: RbacSnapshot | null | undefined): boolean {
  if (!rbac) return false;
  return rbac.roles.length > 0;
}

/**
 * Matriz inicial de permissões por módulo (UI-only).
 * Backend/RLS continua sendo a verdade final.
 */
export function canAccessModule(rbac: RbacSnapshot | null | undefined, module: GpModule): boolean {
  // Default deny
  if (!isAuthenticatedWithRole(rbac)) return false;

  // Admin vê tudo
  if (isAdmin(rbac)) return true;

  // Regras iniciais (você pode ajustar depois, mas aqui já fica centralizado)
  switch (module) {
    case "DASHBOARD":
      return true;

    case "AGENDA":
    case "MATERIAIS":
      return hasAnyRole(rbac, ["COORD_GERAL", "COORD_COMUNICACAO", "ASSESSOR", "COLABORADOR", "APOIADOR", "ELEITOR"]);

    case "USUARIOS":
      return hasAnyRole(rbac, ["COORD_GERAL"]);

    case "TERRITORIOS":
      return hasAnyRole(rbac, ["COORD_GERAL", "COORD_TERRITORIO"]);

    case "METAS":
    case "METRICAS":
      return hasAnyRole(rbac, ["COORD_GERAL", "COORD_TERRITORIO", "ASSESSOR", "COLABORADOR"]);

    case "JURIDICO":
      return hasAnyRole(rbac, ["COORD_GERAL"]);

    case "LOGS":
      return false; // somente admin (já retornaria true acima)

    default:
      return false;
  }
}
