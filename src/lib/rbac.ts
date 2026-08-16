// src/lib/rbac.ts
// Núcleo RBAC do GPV4-FRONT
// Fonte real: users_profile + gp.role_assignments
// Regra raiz: default deny.
// Estratégia adotada: normalização robusta no FRONT sem mexer no banco.

export type GpRole =
  | "CIO"
  | "CIO_ADJ"
  | "COORD_GERAL"
  | "COORDENADOR DE COMUNICACAO"
  | "COORDENADOR JURIDICO"
  | "COORDENADOR CONTABIL"
  | "COORDENADOR CONTABIL_FINANCEIRO"
  | "COORDENADOR CONTABIL/FINANCEIRO"
  | "COORDENADOR DE LOGISTICA"
  | "COORDENADOR DE OPERACOES"
  | "COORDENADOR DE AUDITORIA E CONTROLE"
  | "COORDENADOR AUDITORIA_CONTROLE"
  | "COORDENADOR DE AGENDA E EVENTOS"
  | "COORDENADOR DE TERRITORIO"
  | "COORDENADOR DE CADASTROS"
  | "COORDENADOR DE MOBILIZACAO"
  | "COORDENADOR DE OPERACOES DE CAMPO"
  | "COORDENADOR DE MIDIAS"
  | "COORDENADOR DE MIDIAS DIGITAIS"
  | "COORDENADOR DE MATERIAIS"
  | "COORDENADOR DE MATERIAIS DIGITAIS"
  | "COORD_LOGISTICA"
  | "COORD_TERRITORIO"
  | "COMUNICACAO"
  | "LOGISTICA"
  | "JURIDICO"
  | "CONTABIL"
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

export type CanonicalRole =
  | "CIO"
  | "CIO_ADJ"
  | "COORD_GERAL"
  | "COORD_COMUNICACAO"
  | "COORD_JURIDICO"
  | "COORD_CONTABIL_FINANCEIRO"
  | "COORD_LOGISTICA"
  | "COORD_OPERACOES"
  | "COORD_AUDITORIA_CONTROLE"
  | "COORD_AGENDA_EVENTOS"
  | "COORD_TERRITORIO"
  | "COORD_CADASTROS"
  | "COORD_MOBILIZACAO"
  | "COORD_OPERACOES_CAMPO"
  | "COORD_MIDIAS"
  | "COORD_MIDIAS_DIGITAIS"
  | "COORD_MATERIAIS"
  | "COORD_MATERIAIS_DIGITAIS"
  | "ASSESSOR"
  | "COLABORADOR"
  | "APOIADOR"
  | "ELEITOR";

export const SOVEREIGN_ROLES: readonly CanonicalRole[] = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
] as const;

export const ADMIN_DASHBOARD_ROLES: readonly CanonicalRole[] = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
] as const;

export const AGENDA_FULL_MANAGEMENT_ROLES: readonly CanonicalRole[] = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "COORD_COMUNICACAO",
] as const;

export const AGENDA_RESTRICTED_CONSUMPTION_ROLES: readonly CanonicalRole[] = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "COORD_COMUNICACAO",
  "COORD_JURIDICO",
  "COORD_CONTABIL_FINANCEIRO",
  "COORD_LOGISTICA",
  "COORD_OPERACOES",
  "COORD_AUDITORIA_CONTROLE",
  "COORD_AGENDA_EVENTOS",
  "COORD_TERRITORIO",
  "COORD_CADASTROS",
  "COORD_MOBILIZACAO",
  "COORD_OPERACOES_CAMPO",
  "COORD_MIDIAS",
  "COORD_MIDIAS_DIGITAIS",
  "COORD_MATERIAIS",
  "COORD_MATERIAIS_DIGITAIS",
] as const;

export const TERRITORIO_FIELD_ROLES: readonly CanonicalRole[] = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
] as const;

// 🔽 RESTO DO ARQUIVO — NÃO ALTERADO

export function isActiveRole(r: RoleAssignment): boolean {
  return String(r.status).trim().toUpperCase() === "ACTIVE";
}

function normalizeToken(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

export function normalizeRole(role: GpRole | string): CanonicalRole {
  const normalized = normalizeToken(role);

  switch (normalized) {
    case "CIO":
      return "CIO";
    case "CIO_ADJ":
      return "CIO_ADJ";
    case "COORD_GERAL":
      return "COORD_GERAL";

    case "COORDENADOR DE COMUNICACAO":
    case "COMUNICACAO":
      return "COORD_COMUNICACAO";

    case "COORDENADOR JURIDICO":
    case "JURIDICO":
      return "COORD_JURIDICO";

    case "COORDENADOR CONTABIL":
    case "COORDENADOR CONTABIL_FINANCEIRO":
    case "COORDENADOR CONTABIL/FINANCEIRO":
    case "CONTABIL":
      return "COORD_CONTABIL_FINANCEIRO";

    case "COORDENADOR DE LOGISTICA":
    case "COORD_LOGISTICA":
    case "LOGISTICA":
      return "COORD_LOGISTICA";

    case "COORDENADOR DE OPERACOES":
      return "COORD_OPERACOES";

    case "COORDENADOR DE AUDITORIA E CONTROLE":
    case "COORDENADOR AUDITORIA_CONTROLE":
      return "COORD_AUDITORIA_CONTROLE";

    case "COORDENADOR DE AGENDA E EVENTOS":
      return "COORD_AGENDA_EVENTOS";

    case "COORDENADOR DE TERRITORIO":
    case "COORD_TERRITORIO":
      return "COORD_TERRITORIO";

    case "COORDENADOR DE CADASTROS":
      return "COORD_CADASTROS";

    case "COORDENADOR DE MOBILIZACAO":
      return "COORD_MOBILIZACAO";

    case "COORDENADOR DE OPERACOES DE CAMPO":
      return "COORD_OPERACOES_CAMPO";

    case "COORDENADOR DE MIDIAS":
      return "COORD_MIDIAS";

    case "COORDENADOR DE MIDIAS DIGITAIS":
      return "COORD_MIDIAS_DIGITAIS";

    case "COORDENADOR DE MATERIAIS":
      return "COORD_MATERIAIS";

    case "COORDENADOR DE MATERIAIS DIGITAIS":
      return "COORD_MATERIAIS_DIGITAIS";

    case "ASSESSOR":
      return "ASSESSOR";

    case "COLABORADOR":
      return "COLABORADOR";

    case "APOIADOR":
      return "APOIADOR";

    case "ELEITOR":
      return "ELEITOR";

    default:
      return normalized as CanonicalRole;
  }
}