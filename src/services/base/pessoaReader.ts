/**
 * ============================================================
 * GPV4
 * VOLUME 01
 * BASE POLÍTICA
 * ETAPA 1.2
 *
 * Pessoa Reader
 *
 * Responsável exclusivamente pela leitura institucional da Pessoa.
 *
 * Não possui regras de negócio.
 * Não calcula indicadores.
 * Não altera dados.
 * ============================================================
 */

import { supabase } from "../../lib/supabase";
import { PessoaMapper } from "../../mappers/base/PessoaMapper";

import type { Pessoa } from "../../types/pessoa";

export class PessoaReader {
  /**
   * Obtém uma Pessoa pelo e-mail.
   *
   * Fonte oficial inicial:
   * gp.v_governanca_superior_v1
   */
  static async obterPorEmail(email: string): Promise<Pessoa | null> {
    const emailNormalizado = email.trim().toLowerCase();

    if (!emailNormalizado) {
      return null;
    }

    const { data, error } = await supabase
      .from("v_governanca_superior_v1")
      .select("usuario_id,full_name,email,phone,cidade_nome,role_atual,possui_role_ativa,possui_auth,is_indicado,created_at")
      .ilike("email", emailNormalizado)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return null;
    }

    return PessoaMapper.fromRaw(data);
  }

  /**
   * Obtém uma Pessoa pelo identificador institucional.
   *
   * A busca considera o campo usuario_id da view global.
   */
  static async obterPorId(id: string): Promise<Pessoa | null> {
    const idNormalizado = id.trim();

    if (!idNormalizado) {
      return null;
    }

    const { data, error } = await supabase
      .from("v_governanca_superior_v1")
      .select("usuario_id,full_name,email,phone,cidade_nome,role_atual,possui_role_ativa,possui_auth,is_indicado,created_at")
      .eq("usuario_id", idNormalizado)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return null;
    }

    return PessoaMapper.fromRaw(data);
  }

  /**
   * Lista Pessoas da Base Política.
   *
   * Leitura limitada para evitar sobrecarga no front.
   * A paginação e os filtros executivos serão evoluídos em etapa posterior.
   */
  static async listar(limit = 120): Promise<Pessoa[]> {
    const { data, error } = await supabase
      .from("v_governanca_superior_v1")
      .select("usuario_id,full_name,email,phone,cidade_nome,role_atual,possui_role_ativa,possui_auth,is_indicado,created_at,status_global,apto_para_indicacao,total_interacoes_agenda")
      .order("status_global", { ascending: true, nullsFirst: false })
      .order("apto_para_indicacao", { ascending: false, nullsFirst: false })
      .order("total_interacoes_agenda", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (error) {
      throw error;
    }

    return (data ?? []).map((item) => PessoaMapper.fromRaw(item));
  }
}
