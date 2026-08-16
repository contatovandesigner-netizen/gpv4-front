/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Agregador da Base Política
 * ==========================================================
 */

import type { Pessoa } from "./pessoa";
import type { Evidencia, IndicadorEvidencia } from "./evidencias";

export interface BasePolitica {
  pessoa: Pessoa;

  evidencias: Evidencia[];

  indicadores: IndicadorEvidencia[];

  ultimaAtualizacao?: string | null;
}