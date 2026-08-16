import { IndicadorMapper } from "../../mappers/base/IndicadorMapper";
import type { Evidencia, IndicadorEvidencia } from "../../types/evidencias";

export class IndicadoresReader {
  static consolidarPorEvidencias(evidencias: Evidencia[]): IndicadorEvidencia[] {
    return IndicadorMapper.agrupar(evidencias);
  }

  static listarPorEvidencias(evidencias: Evidencia[]): IndicadorEvidencia[] {
    return IndicadorMapper.fromEvidencias(evidencias);
  }

  static totalizar(indicadores: IndicadorEvidencia[]): number {
    return IndicadorMapper.total(indicadores);
  }
}