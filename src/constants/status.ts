/**
 * GPV4 – Constants
 * Status institucionais reutilizáveis.
 *
 * Este arquivo não representa tabela.
 * Ele define vocabulário oficial da plataforma.
 */

export const STATUS_PESSOA = {
  PUBLICA: "PUBLICA",
  INDICADA: "INDICADA",
  AUTENTICADA: "AUTENTICADA",
  ROLE_ATIVA: "ROLE_ATIVA",
  INATIVA: "INATIVA",
} as const;

export type StatusPessoa =
  (typeof STATUS_PESSOA)[keyof typeof STATUS_PESSOA];

export const STATUS_OPERACIONAL = {
  ATIVO: "ATIVO",
  INATIVO: "INATIVO",
  EM_OBSERVACAO: "EM_OBSERVACAO",
  AGUARDANDO_HISTORICO: "AGUARDANDO_HISTORICO",
  RISCO_OPERACIONAL: "RISCO_OPERACIONAL",
  POTENCIAL_IDENTIFICADO: "POTENCIAL_IDENTIFICADO",
  ARQUIVADO: "ARQUIVADO",
} as const;

export type StatusOperacional =
  (typeof STATUS_OPERACIONAL)[keyof typeof STATUS_OPERACIONAL];

export const STATUS_ROLE = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  PENDING: "PENDING",
  REVOKED: "REVOKED",
} as const;

export type StatusRole =
  (typeof STATUS_ROLE)[keyof typeof STATUS_ROLE];