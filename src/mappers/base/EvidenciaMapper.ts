/**
 * ==========================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Evidência Mapper
 * ==========================================================
 */

import { ORIGEM_MODULO, type OrigemModulo } from "../../constants/origens";
import type { Evidencia } from "../../types/evidencias";

export type EvidenciaRawData = {
  id?: string | null;
  pessoa_id?: string | null;
  usuario_id?: string | null;
  user_id?: string | null;
  email?: string | null;

  origem?: OrigemModulo | string | null;
  titulo?: string | null;
  descricao?: string | null;
  created_at?: string | null;
  data?: string | null;
  referencia_id?: string | null;

  tipo?: string | null;
  evento?: string | null;
  modulo?: string | null;
};

function texto(value: unknown): string {
  return String(value ?? "").trim();
}

function valorOuNull(value: unknown): string | null {
  const clean = texto(value);
  return clean.length > 0 ? clean : null;
}

function origemValida(value: unknown): OrigemModulo {
  const origem = texto(value).toUpperCase();

  const origemEncontrada = Object.values(ORIGEM_MODULO).find(
    (item) => item === origem
  );

  return origemEncontrada ?? ORIGEM_MODULO.LOGS;
}

export class EvidenciaMapper {
  static fromRaw(raw: EvidenciaRawData): Evidencia {
    const origem = origemValida(raw.origem ?? raw.modulo);

    return {
      id: valorOuNull(raw.id),
      pessoaId:
        valorOuNull(raw.pessoa_id) ??
        valorOuNull(raw.usuario_id) ??
        valorOuNull(raw.user_id) ??
        valorOuNull(raw.email),

      origem,

      titulo:
        valorOuNull(raw.titulo) ??
        valorOuNull(raw.tipo) ??
        valorOuNull(raw.evento) ??
        "Evidência operacional",

      descricao:
        valorOuNull(raw.descricao) ??
        `Registro operacional originado do módulo ${origem}.`,

      data: valorOuNull(raw.data) ?? valorOuNull(raw.created_at),

      referenciaId: valorOuNull(raw.referencia_id) ?? valorOuNull(raw.id),

      peso: 1,
    };
  }

  static fromRawList(rows: EvidenciaRawData[] = []): Evidencia[] {
    return rows.map((row) => EvidenciaMapper.fromRaw(row));
  }
}