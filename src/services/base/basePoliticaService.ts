import { supabase } from "../../lib/supabase";

export type RegistroBase = Record<string, unknown>;

export interface PaginaBase<T extends RegistroBase = RegistroBase> {
  registros: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

export type SecaoBase = "pessoas" | "publicos" | "estrutura" | "eleitores" | "nucleos";

const POR_PAGINA = 20;

async function rpc<T>(nome: string, parametros?: RegistroBase): Promise<T> {
  const { data, error } = await supabase.rpc(nome, parametros);
  if (error) throw new Error(error.message);
  return data as T;
}

function paginar(registros: RegistroBase[], pagina: number): PaginaBase {
  return {
    registros,
    total: Number(registros[0]?.total_registros ?? 0),
    pagina,
    porPagina: POR_PAGINA,
  };
}

export class BasePoliticaService {
  static resumoExecutivo(): Promise<RegistroBase> {
    return rpc("rpc_base_visao_global_v2");
  }

  static resumoGlobalNucleos(): Promise<RegistroBase> {
    return rpc("rpc_base_resumo_global_nucleos_v1");
  }

  static async pesquisar(
    secao: SecaoBase,
    busca = "",
    pagina = 1,
    inicial = ""
  ): Promise<PaginaBase> {
    const comuns = {
      p_busca: busca.trim() || null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    };

    if (secao === "pessoas") {
      return paginar(await rpc("rpc_base_pesquisar_visao_estrategica_v2", {
        ...comuns,
        p_busca: busca.trim() || inicial || null,
      }), pagina);
    }
    if (secao === "publicos") {
      return paginar(await rpc("rpc_base_pesquisar_publicos_v1", { ...comuns, p_inicial: inicial || null }), pagina);
    }
    if (secao === "estrutura") {
      return paginar(await rpc("rpc_base_pesquisar_estrutura_interna_v1", { ...comuns, p_inicial: inicial || null }), pagina);
    }
    if (secao === "eleitores") {
      return paginar(await rpc("rpc_base_pesquisar_eleitores_v3", { ...comuns, p_inicial: inicial || null }), pagina);
    }
    return paginar(await rpc("rpc_base_pesquisar_nucleos_v3", comuns), pagina);
  }

  static async pesquisarEstruturaInterna(
    situacao = "ATIVAS", busca = "", pagina = 1, inicial = "", responsabilidade = ""
  ): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_pesquisar_estrutura_interna_v3", {
      p_busca: busca.trim() || null,
      p_situacao: situacao,
      p_responsabilidade: responsabilidade || null,
      p_inicial: inicial || null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static async pesquisarPublicosTipo(
    tipo: "COLABORADOR" | "APOIADOR", busca = "", pagina = 1, inicial = ""
  ): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_pesquisar_publicos_v1", {
      p_busca: busca.trim() || null,
      p_tipo: tipo,
      p_status: null,
      p_inicial: inicial || null,
      p_cidade_id: null,
      p_bairro_id: null,
      p_condominio_id: null,
      p_area_rural_id: null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static detalhePessoa(pessoaId: string): Promise<RegistroBase> {
    return rpc("rpc_base_cadastro_individual_v1", { p_pessoa_id: pessoaId });
  }

  static detalheEleitor(eleitorId: string): Promise<RegistroBase> {
    return rpc("rpc_base_cadastro_eleitor_v1", { p_eleitor_id: eleitorId });
  }

  static listarTerritoriosEleitores(tipo: string, cidadeId: string): Promise<RegistroBase[]> {
    return rpc("rpc_base_listar_territorios_eleitores_v1", { p_tipo: tipo, p_cidade_id: cidadeId });
  }

  static async pesquisarEleitoresTerritorio(tipo: string, territorioId: string, busca = "", pagina = 1, inicial = ""): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_pesquisar_eleitores_territorio_v1", {
      p_tipo: tipo, p_territorio_id: territorioId || null, p_busca: busca.trim() || null,
      p_inicial: inicial || null, p_pagina: pagina, p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static detalheNucleo(nucleoId: string): Promise<RegistroBase> {
    return rpc("rpc_base_nucleo_detalhe_v2", { p_nucleo_id: nucleoId });
  }

  static async inteligenciaNucleos(busca = "", pagina = 1): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_inteligencia_nucleos_v1", {
      p_busca: busca.trim() || null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static async pesquisarNucleosTipo(tipoTerritorial: string, busca = "", pagina = 1): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_pesquisar_nucleos_tipo_v1", {
      p_tipo_territorial: tipoTerritorial,
      p_busca: busca.trim() || null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static async inteligenciaNucleosTipo(tipoTerritorial: string, busca = "", pagina = 1): Promise<PaginaBase> {
    return paginar(await rpc("rpc_base_inteligencia_nucleos_tipo_v1", {
      p_tipo_territorial: tipoTerritorial,
      p_busca: busca.trim() || null,
      p_pagina: pagina,
      p_por_pagina: POR_PAGINA,
    }), pagina);
  }

  static criarNucleo(nome: string, objetivo: string, cidadeId: string, tipoTerritorial: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_criar_v3", { p_nome: nome, p_objetivo: objetivo, p_cidade_id: cidadeId, p_tipo_territorial: tipoTerritorial });
  }

  static pesquisarCidades(busca: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_cidades_v1", { p_busca: busca, p_pagina: 1, p_por_pagina: 20 });
  }

  static pesquisarResponsaveis(busca: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_responsaveis_v1", { p_busca: busca, p_pagina: 1, p_por_pagina: 20 });
  }

  static pesquisarCoordenadoresTerritorio(busca: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_coordenadores_territorio_v1", { p_busca: busca, p_pagina: 1, p_por_pagina: 20 });
  }

  static criarMetaNucleo(nucleoId: string, titulo: string, descricao: string, valor: number, inicio: string, fim: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_criar_meta_v1", { p_nucleo_id: nucleoId, p_titulo: titulo, p_descricao: descricao, p_meta_valor: valor, p_data_inicio: inicio, p_data_fim: fim });
  }

  static resultadosNucleo(nucleoId: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_resultados_v1", { p_nucleo_id: nucleoId });
  }

  static pesquisarTerritorios(busca: string, tipo?: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_territorios_v1", {
      p_busca: busca, p_tipo: tipo || null, p_pagina: 1, p_por_pagina: 20,
    });
  }

  static adicionarTerritorio(nucleoId: string, tipo: string, territorioId: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_adicionar_territorio_v1", {
      p_nucleo_id: nucleoId, p_tipo: tipo, p_territorio_id: territorioId,
    });
  }

  static pesquisarCandidatos(nucleoId: string, busca: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_candidatos_v1", {
      p_nucleo_id: nucleoId, p_busca: busca, p_pagina: 1, p_por_pagina: 20,
    });
  }

  static pesquisarCandidatosCriacao(busca: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_pesquisar_candidatos_criacao_v1", {
      p_busca: busca, p_pagina: 1, p_por_pagina: 20,
    });
  }

  static validarIdentidadeNucleo(nome: string, email: string, telefone: string, finalidade: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_validar_identidade_v1", {
      p_nome: nome, p_email: email, p_telefone: telefone, p_finalidade: finalidade,
    });
  }

  static listarNucleosExistentesLocal(tipo: string, territorioId: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_listar_existentes_local_v1", { p_tipo_territorial: tipo, p_territorio_id: territorioId });
  }

  static listarLocaisComNucleo(tipo: string, cidadeId: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_listar_locais_criados_v1", { p_tipo_territorial: tipo, p_cidade_id: cidadeId });
  }

  static criarNucleoCompleto(dados: {
    tipo: string; territorioId: string; nome: string; objetivo: string;
    responsavelEmail: string;
    equipe: Array<{ email: string; funcao: string }>;
    metaTitulo: string; metaDescricao: string; metaValor: number; metaInicio: string; metaFim: string;
  }): Promise<RegistroBase> {
    return rpc("rpc_nucleo_criar_completo_v1", {
      p_tipo_territorial: dados.tipo, p_territorio_id: dados.territorioId,
      p_nome: dados.nome, p_objetivo: dados.objetivo,
      p_responsavel_email: dados.responsavelEmail,
      p_equipe: dados.equipe, p_meta_titulo: dados.metaTitulo, p_meta_descricao: dados.metaDescricao,
      p_meta_valor: dados.metaValor, p_meta_inicio: dados.metaInicio, p_meta_fim: dados.metaFim,
    });
  }

  static criarLocalENucleoCompleto(dados: {
    tipo: string; cidadeId: string; localNome: string; objetivo: string;
    responsavelEmail: string;
    equipe: Array<{ email: string; funcao: string }>;
    metaTitulo: string; metaDescricao: string; metaValor: number; metaInicio: string; metaFim: string;
  }): Promise<RegistroBase> {
    return rpc("rpc_nucleo_criar_local_e_completo_v1", {
      p_tipo_territorial: dados.tipo, p_cidade_id: dados.cidadeId, p_local_nome: dados.localNome,
      p_objetivo: dados.objetivo, p_responsavel_email: dados.responsavelEmail,
      p_equipe: dados.equipe,
      p_meta_titulo: dados.metaTitulo, p_meta_descricao: dados.metaDescricao,
      p_meta_valor: dados.metaValor, p_meta_inicio: dados.metaInicio, p_meta_fim: dados.metaFim,
    });
  }

  static adicionarPessoaNucleo(
    nucleoId: string, email: string, funcao: string, territorios: string[], experienciaFim?: string
  ): Promise<RegistroBase> {
    return rpc("rpc_nucleo_adicionar_pessoa_por_email_v1", {
      p_nucleo_id: nucleoId, p_email: email, p_funcao: funcao,
      p_territorios: territorios, p_experiencia_fim_prevista: experienciaFim || null,
    });
  }

  static ativarNucleo(nucleoId: string): Promise<RegistroBase> {
    return rpc("rpc_ativar_nucleo_base_v1", { p_nucleo_id: nucleoId });
  }

  static listarNucleosGestor(): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_gestor_listar_v1");
  }

  static detalheNucleoGestor(nucleoId: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_gestao_detalhe_v1", { p_nucleo_id: nucleoId });
  }

  static listarNucleosPublicos(email: string): Promise<RegistroBase[]> {
    return rpc("rpc_nucleo_publico_listar_v1", { p_email: email });
  }

  static detalheNucleoPublico(email: string, nucleoId: string): Promise<RegistroBase> {
    return rpc("rpc_nucleo_publico_detalhe_v1", { p_email: email, p_nucleo_id: nucleoId });
  }

}
