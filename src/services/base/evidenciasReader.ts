import { supabase } from "../../lib/supabase";
import { ORIGEM_MODULO } from "../../constants/origens";
import { EvidenciaMapper } from "../../mappers/base/EvidenciaMapper";
import type { Evidencia } from "../../types/evidencias";

export class EvidenciasReader {
  static async listarPorPessoaId(pessoaId: string): Promise<Evidencia[]> {
    const id = pessoaId.trim();
    if (!id) return [];

    const { data, error } = await supabase
      .from("v_governanca_superior_v1")
      .select("usuario_id,email,status_global,decisao_global,created_at")
      .eq("usuario_id", id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return [];

    return [
      EvidenciaMapper.fromRaw({
        id: data.usuario_id,
        usuario_id: data.usuario_id,
        origem: ORIGEM_MODULO.GOVERNANCA,
        titulo: "Leitura de Governança",
        descricao: String(data.status_global ?? data.decisao_global ?? "Registro consolidado de governança."),
        created_at: data.created_at,
        referencia_id: data.usuario_id,
      }),
    ];
  }

  static async listarPorEmail(email: string): Promise<Evidencia[]> {
    const emailNormalizado = email.trim().toLowerCase();
    if (!emailNormalizado) return [];

    const { data, error } = await supabase
      .from("v_governanca_superior_v1")
      .select("usuario_id,email,status_global,decisao_global,created_at,total_interacoes_agenda,total_leituras,total_ciencia,total_download,ultima_atividade_agenda,total_producao_30d,total_cadastros_30d,dias_sem_produzir,ultima_producao_em")
      .ilike("email", emailNormalizado)
      .maybeSingle();

    if (error) throw error;
    if (!data) return [];

    return [
      EvidenciaMapper.fromRaw({
        id: data.usuario_id,
        usuario_id: data.usuario_id,
        email: data.email,
        origem: ORIGEM_MODULO.GOVERNANCA,
        titulo: "Leitura de Governança",
        descricao: String(data.status_global ?? data.decisao_global ?? "Registro consolidado de governança."),
        created_at: data.created_at,
        referencia_id: data.usuario_id,
      }),

      EvidenciaMapper.fromRaw({
        id: `${data.usuario_id}-agenda`,
        usuario_id: data.usuario_id,
        email: data.email,
        origem: ORIGEM_MODULO.AGENDA,
        titulo: "Engajamento de Agenda",
        descricao: `Interações: ${data.total_interacoes_agenda ?? 0}. Leituras: ${data.total_leituras ?? 0}. Ciência: ${data.total_ciencia ?? 0}. Downloads: ${data.total_download ?? 0}.`,
        created_at: data.ultima_atividade_agenda,
        referencia_id: data.usuario_id,
      }),

      EvidenciaMapper.fromRaw({
        id: `${data.usuario_id}-producao`,
        usuario_id: data.usuario_id,
        email: data.email,
        origem: ORIGEM_MODULO.PRODUCAO,
        titulo: "Produção Operacional",
        descricao: `Produção 30d: ${data.total_producao_30d ?? 0}. Cadastros 30d: ${data.total_cadastros_30d ?? 0}. Dias sem produzir: ${data.dias_sem_produzir ?? 0}.`,
        created_at: data.ultima_producao_em,
        referencia_id: data.usuario_id,
      }),
    ];
  }
}
