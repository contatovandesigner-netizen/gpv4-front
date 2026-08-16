/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Indicador Mapper
 *
 * Responsável por transformar Evidências em Indicadores.
 *
 * Não consulta banco.
 * Não altera dados.
 * Apenas realiza mapeamento e consolidação.
 * ==========================================================
 */

import type { Evidencia, IndicadorEvidencia } from "../../types/evidencias";

export class IndicadorMapper {
  static fromEvidencias(evidencias: Evidencia[]): IndicadorEvidencia[] {
    return evidencias.map((item) => ({
      chave: item.origem,
      rotulo: item.titulo,
      valor: item.peso,
      origem: item.origem,
    }));
  }

  static agrupar(evidencias: Evidencia[]): IndicadorEvidencia[] {
    const mapa = new Map<string, IndicadorEvidencia>();

    evidencias.forEach((item) => {
      const existente = mapa.get(item.origem);

      if (existente) {
        existente.valor += item.peso;
        return;
      }

      mapa.set(item.origem, {
        chave: item.origem,
        rotulo: item.origem,
        valor: item.peso,
        origem: item.origem,
      });
    });

    return Array.from(mapa.values());
  }

  static total(indicadores: IndicadorEvidencia[]): number {
    return indicadores.reduce(
      (total, indicador) => total + indicador.valor,
      0
    );
  }
}