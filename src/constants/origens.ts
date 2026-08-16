/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 *
 * Origens institucionais de dados e evidências
 * ==========================================================
 */

export const ORIGEM_MODULO = {
  CADASTRO: "CADASTRO",
  INDICACAO: "INDICACAO",
  GOVERNANCA: "GOVERNANCA",
  AGENDA: "AGENDA",
  COMUNICADOS: "COMUNICADOS",
  PRODUCAO: "PRODUCAO",
  METAS: "METAS",
  TERRITORIOS: "TERRITORIOS",
  LOGS: "LOGS",
} as const;

export type OrigemModulo =
  (typeof ORIGEM_MODULO)[keyof typeof ORIGEM_MODULO];

export const ORIGEM_DADO_PESSOA = {
  GP_ELEITORES: "GP_ELEITORES",
  GP_COLABORADORES_APOIADORES: "GP_COLABORADORES_APOIADORES",
  ROLE_ASSIGNMENTS: "ROLE_ASSIGNMENTS",
  V_ELEITORES_ATIVOS: "V_ELEITORES_ATIVOS",
  V_GOVERNANCA_GLOBAL_USUARIOS_V2: "V_GOVERNANCA_GLOBAL_USUARIOS_V2",
} as const;

export type OrigemDadoPessoa =
  (typeof ORIGEM_DADO_PESSOA)[keyof typeof ORIGEM_DADO_PESSOA];