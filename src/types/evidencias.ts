/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Entidade de Domínio
 * Evidências
 * ==========================================================
 */

import type { OrigemModulo } from "../constants/origens";

export interface FonteEvidencia {
  origem: OrigemModulo;
  nome: string;
  descricao?: string;
}

export interface Evidencia {
  id?: string | null;
  pessoaId?: string | null;

  origem: OrigemModulo;
  titulo: string;
  descricao: string;

  data?: string | null;
  referenciaId?: string | null;

  /**
   * Peso institucional da evidência.
   * Toda evidência precisa possuir peso.
   */
  peso: number;
}

export interface IndicadorEvidencia {
  chave: string;
  rotulo: string;
  valor: number;
  origem: OrigemModulo;
}