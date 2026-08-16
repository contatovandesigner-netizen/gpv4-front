/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 *
 * Constantes institucionais
 * ==========================================================
 */

/**
 * Classificação institucional da Pessoa.
 */
export const TIPO_PESSOA = {
  PATRIMONIO_POLITICO: "PATRIMONIO_POLITICO",
  ESTRUTURA_INTERNA: "ESTRUTURA_INTERNA",
} as const;

export type TipoPessoa =
  (typeof TIPO_PESSOA)[keyof typeof TIPO_PESSOA];

/**
 * Camadas institucionais da Base Política.
 */
export const CAMADA_BASE = {
  PATRIMONIO: "PATRIMONIO",
  ESTRUTURA: "ESTRUTURA",
} as const;

export type CamadaBase =
  (typeof CAMADA_BASE)[keyof typeof CAMADA_BASE];

/**
 * Origem da Pessoa dentro da plataforma.
 *
 * Não representa tabela.
 * Representa apenas a origem institucional.
 */
export const ORIGEM_PESSOA = {
  PUBLICO: "PUBLICO",
  INDICACAO: "INDICACAO",
  ESTRUTURA: "ESTRUTURA",
} as const;

export type OrigemPessoa =
  (typeof ORIGEM_PESSOA)[keyof typeof ORIGEM_PESSOA];