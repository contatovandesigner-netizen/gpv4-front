// src/pages/Dashboard.tsx

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { BasePoliticaService, type RegistroBase } from "../services/base/basePoliticaService";

type RoleRow = { role: string; status: string };
type ViewRow = Record<string, number | string | boolean | null>;
type CardTone = "ok" | "warn" | "danger" | "critical" | "info" | "soft";

type DashboardData = {
  kpis: ViewRow | null;
  agenda: ViewRow | null;
  comunicados: ViewRow | null;
  metas: ViewRow | null;
  territorio: ViewRow | null;
  governanca: ViewRow | null;
  indicacoes: ViewRow | null;
  alertas: ViewRow | null;
};

const EMPTY_DASHBOARD: DashboardData = {
  kpis: null,
  agenda: null,
  comunicados: null,
  metas: null,
  territorio: null,
  governanca: null,
  indicacoes: null,
  alertas: null,
};

function normRole(value: string | null | undefined) {
  return String(value || "").trim().toUpperCase();
}

function getNumber(row: ViewRow | null, key: string): number {
  const raw = row?.[key];
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === "string") {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function fmtNumber(value: number | string | null | undefined) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed.toLocaleString("pt-BR") : "0";
}

function fmtDecimal(value: number | string | null | undefined) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed)
    ? parsed.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    : "0";
}

function fmtDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR");
}

async function fetchSingleView(viewName: string): Promise<ViewRow | null> {
  const { data, error } = await supabase.schema("gp").from(viewName).select("*").maybeSingle();
  if (error) throw new Error(`${viewName}: ${error.message}`);
  return (data as ViewRow | null) ?? null;
}

function alertTone(value: number): CardTone {
  if (value >= 5) return "critical";
  if (value > 0) return "danger";
  return "ok";
}

function warnTone(value: number): CardTone {
  return value > 0 ? "warn" : "ok";
}

function executiveStatus(args: {
  error: string | null;
  alertasAtivos: number;
  producaoCritica: number;
  metasCriticas: number;
  indicacoesPendentes: number;
  aptosParaAnalise: number;
}) {
  if (args.error) {
    return {
      label: "ATENÇÃO TÉCNICA",
      tone: "danger" as CardTone,
      desc: "Existe erro de carregamento ou permissão em alguma fonte executiva.",
    };
  }

  if (args.alertasAtivos >= 5 || args.producaoCritica >= 5) {
    return {
      label: "ALERTA OPERACIONAL",
      tone: "critical" as CardTone,
      desc: "Há volume relevante de alertas ativos exigindo decisão superior.",
    };
  }

  if (args.metasCriticas > 0) {
    return {
      label: "ATENÇÃO ESTRATÉGICA",
      tone: "danger" as CardTone,
      desc: "Existem metas em vermelho exigindo intervenção da liderança.",
    };
  }

  if (args.indicacoesPendentes > 0) {
    return {
      label: "DECISÃO PENDENTE",
      tone: "warn" as CardTone,
      desc: "Há indicações aguardando ativação ou decisão superior.",
    };
  }

  if (args.aptosParaAnalise > 0) {
    return {
      label: "OPORTUNIDADE ATIVA",
      tone: "info" as CardTone,
      desc: "Há pessoas aptas para análise, aproximação ou indicação.",
    };
  }

  return {
    label: "ESTÁVEL",
    tone: "ok" as CardTone,
    desc: "Nenhuma prioridade crítica foi detectada no momento.",
  };
}


type ModuleIntelligence = {
  tone: CardTone;
  situacao: string;
  motivo: string;
  impacto: string;
  recomendacao: string;
  mainLabel: string;
  mainValue: string;
};

type BankModuleSummary = {
  modulo: string;
  contextos_total: number;
  avaliaveis: number;
  em_carencia: number;
  sem_oportunidade: number;
  sem_dado: number;
  semaforos: { verde: number; amarelo: number; vermelho: number };
};

type DashboardBankContract = {
  diagnostico_executivo: { status: string; motivo: string; regra: string };
  inteligencia_modular: BankModuleSummary[];
  calculado_em: string;
};

function bankTone(status: string): CardTone {
  const value = String(status || "").toUpperCase();
  if (value.includes("CRIT") || value.includes("VERMELHO")) return "danger";
  if (value.includes("ATEN") || value.includes("AMARELO")) return "warn";
  if (value.includes("VERDE")) return "ok";
  return "soft";
}

function bankModuleIntelligence(summary: BankModuleSummary | undefined, mainLabel: string, mainValue: string): ModuleIntelligence {
  if (!summary) {
    return {
      tone: "soft",
      situacao: "Sem leitura registrada no banco",
      motivo: "Avaliáveis: 0 · Em carência: 0",
      impacto: "Sem oportunidade: 0 · Sem dado: 0",
      recomendacao: "Verdes: 0 · Amarelos: 0 · Vermelhos: 0",
      mainLabel,
      mainValue,
    };
  }

  return {
    tone: summary.semaforos.vermelho > 0 ? "danger" : summary.semaforos.amarelo > 0 ? "warn" : summary.semaforos.verde > 0 ? "ok" : "soft",
    situacao: `${fmtNumber(summary.contextos_total)} contexto(s) registrado(s)`,
    motivo: `Avaliáveis: ${fmtNumber(summary.avaliaveis)} · Em carência: ${fmtNumber(summary.em_carencia)}`,
    impacto: `Sem oportunidade: ${fmtNumber(summary.sem_oportunidade)} · Sem dado: ${fmtNumber(summary.sem_dado)}`,
    recomendacao: `Verdes: ${fmtNumber(summary.semaforos.verde)} · Amarelos: ${fmtNumber(summary.semaforos.amarelo)} · Vermelhos: ${fmtNumber(summary.semaforos.vermelho)}`,
    mainLabel,
    mainValue,
  };
}

/* Inteligências antigas removidas: a verdade modular agora vem do banco.
function agendaIntelligence(agendaOperacional: number): ModuleIntelligence {
  if (agendaOperacional > 0) {
    return {
      tone: "info",
      situacao: "Operação ativa",
      motivo: `${fmtNumber(agendaOperacional)} item(ns) operacional(is) vivo(s) detectado(s) nas views executivas.`,
      impacto: "A rotina operacional possui base ativa para acompanhamento de presença, anexos, confirmações e execução.",
      recomendacao: "Abrir Agenda para revisar a execução, validar próximos eventos e corrigir pendências operacionais.",
      mainLabel: "Operacionais",
      mainValue: fmtNumber(agendaOperacional),
    };
  }

  return {
    tone: "soft",
    situacao: "Sem operação ativa",
    motivo: "Nenhum item operacional vivo foi detectado nas views executivas da Agenda.",
    impacto: "Pode haver ausência de agenda planejada ou operação já encerrada, reduzindo a previsibilidade da rotina.",
    recomendacao: "Abrir Agenda para planejar, revisar ou validar os próximos eventos oficiais.",
    mainLabel: "Operacionais",
    mainValue: fmtNumber(agendaOperacional),
  };
}

function comunicadosIntelligence(comunicadosAtivos: number): ModuleIntelligence {
  if (comunicadosAtivos > 0) {
    return {
      tone: "info",
      situacao: "Comunicação ativa",
      motivo: `${fmtNumber(comunicadosAtivos)} comunicado(s) ativo(s) sustentando leitura oficial, ciência e mobilização.`,
      impacto: "A disseminação institucional está ativa e pode apoiar alinhamento, orientação e mobilização da base.",
      recomendacao: "Abrir Comunicados para acompanhar leitura, ciência, atualização e reforço das mensagens oficiais.",
      mainLabel: "Ativos",
      mainValue: fmtNumber(comunicadosAtivos),
    };
  }

  return {
    tone: "soft",
    situacao: "Sem comunicação ativa",
    motivo: "Nenhum comunicado ativo foi detectado nas views executivas de Comunicação.",
    impacto: "A base pode ficar sem orientação oficial recente, reduzindo alinhamento e mobilização institucional.",
    recomendacao: "Abrir Comunicados para avaliar se há necessidade de nova orientação, ciência ou atualização oficial.",
    mainLabel: "Ativos",
    mainValue: fmtNumber(comunicadosAtivos),
  };
}

function metasIntelligence(metasCriticas: number, mediaExecucao: number): ModuleIntelligence {
  if (metasCriticas > 0) {
    return {
      tone: moduleTone(metasCriticas, 1, 5),
      situacao: metasCriticas >= 5 ? "Crítico" : "Atenção",
      motivo: `${fmtNumber(metasCriticas)} meta(s) em vermelho. Média consolidada de execução: ${fmtDecimal(mediaExecucao)}%.`,
      impacto: "Há risco de não cumprimento estratégico e necessidade de correção de rota pela liderança.",
      recomendacao: "Abrir Metas e priorizar as metas vermelhas com cobrança, replanejamento e acompanhamento superior.",
      mainLabel: "Vermelhas",
      mainValue: fmtNumber(metasCriticas),
    };
  }

  if (mediaExecucao > 0) {
    return {
      tone: "ok",
      situacao: "Saudável",
      motivo: `Nenhuma meta vermelha detectada. Média consolidada de execução: ${fmtDecimal(mediaExecucao)}%.`,
      impacto: "A execução estratégica está preservada, com necessidade apenas de acompanhamento contínuo.",
      recomendacao: "Manter acompanhamento em Metas e agir preventivamente caso a média comece a cair.",
      mainLabel: "Média execução",
      mainValue: `${fmtDecimal(mediaExecucao)}%`,
    };
  }

  return {
    tone: "soft",
    situacao: "Sem sinal crítico",
    motivo: "Nenhuma meta vermelha foi detectada no momento pelas views executivas.",
    impacto: "Não há risco estratégico crítico visível, mas a leitura depende da atualização contínua dos dados.",
    recomendacao: "Abrir Metas para validar planejamento, metas cadastradas e evolução de execução.",
    mainLabel: "Vermelhas",
    mainValue: fmtNumber(metasCriticas),
  };
}

function territoriosIntelligence(improdutivos: number, abaixoMedia: number): ModuleIntelligence {
  const riscoTerritorial = improdutivos + abaixoMedia;

  if (riscoTerritorial > 0) {
    return {
      tone: moduleTone(riscoTerritorial, 1, 5),
      situacao: riscoTerritorial >= 5 ? "Crítico" : "Atenção territorial",
      motivo: `${fmtNumber(improdutivos)} improdutivo(s) monitorado(s) e ${fmtNumber(abaixoMedia)} operador(es) abaixo da média crítica.`,
      impacto: "Há risco de retração territorial, baixa mobilização ou perda de presença operacional no campo.",
      recomendacao: "Abrir Territórios e solicitar ação do responsável territorial sobre os pontos de baixa produção.",
      mainLabel: "Riscos",
      mainValue: fmtNumber(riscoTerritorial),
    };
  }

  return {
    tone: "ok",
    situacao: "Saudável",
    motivo: "Nenhum improdutivo ou operador abaixo da média crítica foi detectado nas views executivas.",
    impacto: "A presença territorial está estável para acompanhamento superior sintético.",
    recomendacao: "Manter leitura de Territórios e acompanhar ranking, médias e evolução de campo.",
    mainLabel: "Improdutivos",
    mainValue: fmtNumber(improdutivos),
  };
}

function governancaIntelligence(aptos: number, producaoCritica: number, score: number): ModuleIntelligence {
  if (producaoCritica > 0) {
    return {
      tone: moduleTone(producaoCritica, 1, 5),
      situacao: producaoCritica >= 5 ? "Crítico" : "Acompanhamento humano",
      motivo: `${fmtNumber(producaoCritica)} pessoa(s) sem produção recente em condição crítica.`,
      impacto: "Há risco humano-operacional por queda de contribuição, desmobilização ou necessidade de reorientação.",
      recomendacao: "Abrir Governança para aproximação, cobrança, reorientação ou redefinição de responsabilidade.",
      mainLabel: "Críticos",
      mainValue: fmtNumber(producaoCritica),
    };
  }

  if (aptos > 0) {
    return {
      tone: "info",
      situacao: "Oportunidade",
      motivo: `${fmtNumber(aptos)} pessoa(s) apta(s) para análise, aproximação, valorização ou nova responsabilidade.`,
      impacto: "Existe oportunidade de crescimento humano, fortalecimento de equipe e melhor distribuição de funções.",
      recomendacao: "Abrir Governança para avaliar promoção, aproximação, indicação ou nova missão operacional.",
      mainLabel: "Aptos",
      mainValue: fmtNumber(aptos),
    };
  }

  return {
    tone: score > 0 ? "ok" : "soft",
    situacao: score > 0 ? "Camada monitorada" : "Aguardando histórico",
    motivo: score > 0 ? `Score operacional consolidado em ${fmtNumber(score)} ponto(s).` : "Sem sinal suficiente para leitura humana conclusiva neste momento.",
    impacto: score > 0 ? "A camada humana possui base mínima para acompanhamento superior." : "A leitura humana ainda depende de histórico operacional mais consistente.",
    recomendacao: score > 0 ? "Manter acompanhamento em Governança e observar evolução de desempenho." : "Aguardar novos registros e validar se as fontes de produção estão alimentando a camada humana.",
    mainLabel: "Score",
    mainValue: fmtNumber(score),
  };
}

function indicacoesIntelligence(pendentes: number, pastasAtivas: number): ModuleIntelligence {
  if (pendentes > 0) {
    return {
      tone: "warn",
      situacao: "Decisão pendente",
      motivo: `${fmtNumber(pendentes)} indicação(ões) aguardando ativação, revisão ou encaminhamento superior.`,
      impacto: "Há risco de travamento na ativação de pessoas, organização estrutural ou fluxo de crescimento da base.",
      recomendacao: "Abrir Indicações para decidir, ativar, revisar ou organizar as pendências estruturais.",
      mainLabel: "Pendentes",
      mainValue: fmtNumber(pendentes),
    };
  }

  return {
    tone: pastasAtivas > 0 ? "ok" : "soft",
    situacao: pastasAtivas > 0 ? "Estrutura disponível" : "Sem estrutura ativa",
    motivo: pastasAtivas > 0 ? `${fmtNumber(pastasAtivas)} pasta(s) ativa(s) sustentando organização, ativação e governança.` : "Nenhuma pasta ativa foi detectada para sustentar o fluxo de indicações.",
    impacto: pastasAtivas > 0 ? "A estrutura está disponível para organização e crescimento controlado da base." : "A ausência de estrutura ativa pode limitar organização, triagem e ativação de indicações.",
    recomendacao: pastasAtivas > 0 ? "Manter Indicações organizadas e acompanhar novas decisões pendentes." : "Abrir Indicações para criar, validar ou reativar a estrutura operacional necessária.",
    mainLabel: "Pastas",
    mainValue: fmtNumber(pastasAtivas),
  };
}

function logsIntelligence(totalAlertas: number, altaCriticidade: number, categorias: number): ModuleIntelligence {
  if (altaCriticidade > 0) {
    return {
      tone: moduleTone(altaCriticidade, 1, 5),
      situacao: altaCriticidade >= 5 ? "Crítico" : "Atenção técnica",
      motivo: `${fmtNumber(altaCriticidade)} alerta(s) de alta criticidade em ${fmtNumber(categorias)} categoria(s).`,
      impacto: "Há risco técnico, operacional ou de auditoria exigindo separação entre erro sistêmico e problema operacional.",
      recomendacao: "Abrir Logs para investigar origem, recorrência, categoria e criticidade dos alertas.",
      mainLabel: "Alta criticidade",
      mainValue: fmtNumber(altaCriticidade),
    };
  }

  if (totalAlertas > 0) {
    return {
      tone: "warn",
      situacao: "Atenção técnica",
      motivo: `${fmtNumber(totalAlertas)} alerta(s) registrado(s) em ${fmtNumber(categorias)} categoria(s), sem alta criticidade detectada.`,
      impacto: "Existe sinal técnico ou operacional que precisa ser acompanhado antes de evoluir para criticidade.",
      recomendacao: "Abrir Logs para monitorar categorias, recorrência e evolução dos registros.",
      mainLabel: "Alertas",
      mainValue: fmtNumber(totalAlertas),
    };
  }

  return {
    tone: categorias > 0 ? "info" : "soft",
    situacao: "Sem alerta crítico",
    motivo: "Nenhum alerta logado em condição crítica foi detectado no momento.",
    impacto: "Não há risco técnico crítico visível nas views executivas atuais.",
    recomendacao: "Manter acompanhamento em Logs e investigar apenas se novos alertas surgirem.",
    mainLabel: "Alertas",
    mainValue: fmtNumber(totalAlertas),
  };
}
*/

export default function Dashboard() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData>(EMPTY_DASHBOARD);
  const [baseEstrategica, setBaseEstrategica] = useState<RegistroBase | null>(null);
  const [baseEstrategicaErro, setBaseEstrategicaErro] = useState<string | null>(null);
  const [bankContract, setBankContract] = useState<DashboardBankContract | null>(null);

  const estruturaAtual = (baseEstrategica?.estrutura_atual ?? {}) as RegistroBase;
  const publicosBase = (estruturaAtual.cadastros_publicos ?? {}) as RegistroBase;
  const internaBase = (estruturaAtual.estrutura_interna ?? {}) as RegistroBase;
  const eleitoresBase = (estruturaAtual.eleitores ?? {}) as RegistroBase;
  const nucleosBase = (estruturaAtual.nucleos_base ?? {}) as RegistroBase;
  const territorioBase = (baseEstrategica?.inteligencia_territorial ?? {}) as RegistroBase;

  const rolePrincipal = useMemo(() => {
    const prioridade = ["CIO", "CIO_ADJ", "COORD_GERAL", "COORDENADOR DE COMUNICACAO"];
    const normalized = roles.map((item) => normRole(item.role));
    return prioridade.find((role) => normalized.includes(role)) || normalized[0] || "SEM ROLE";
  }, [roles]);

  const canGovern = useMemo(() => {
    const normalized = roles.map((item) => normRole(item.role));
    return normalized.includes("CIO") || normalized.includes("CIO_ADJ") || normalized.includes("COORD_GERAL");
  }, [roles]);

  const alertasAltaCriticidade = getNumber(dashboard.alertas, "alertas_alta_criticidade");
  const producaoCritica = getNumber(dashboard.alertas, "sem_producao_criticos");
  const operadoresAbaixoMediaCriticos = getNumber(dashboard.alertas, "operadores_abaixo_media_criticos");
  const improdutivosCriticos = getNumber(dashboard.alertas, "improdutivos_criticos");
  const alertasAtivos = alertasAltaCriticidade + producaoCritica + operadoresAbaixoMediaCriticos + improdutivosCriticos;

  const metasCriticas = getNumber(dashboard.metas, "metas_vermelhas");
  const indicacoesPendentes = getNumber(dashboard.indicacoes, "indicacoes_pendentes");
  const agendaOperacional = getNumber(dashboard.agenda, "agendas_operacionais");
  const aptosParaAnalise = getNumber(dashboard.governanca, "aptos_para_indicacao");
  const scoreOperacional = getNumber(dashboard.governanca, "score_operacional_total");
  const territorioImprodutivos = getNumber(dashboard.territorio, "total_improdutivos_monitorados");
  const comunicadosAtivos = getNumber(dashboard.comunicados, "comunicados_ativos");
  const mediaExecucao = getNumber(dashboard.metas, "media_execucao_percentual");
  const pastasAtivas = getNumber(dashboard.indicacoes, "pastas_ativas");
  const totalAlertasLogados = getNumber(dashboard.alertas, "total_alertas_logados");
  const categoriasAlerta = getNumber(dashboard.alertas, "categorias_alerta");

  const moduleIntelligence = useMemo(
    () => {
      const findModule = (name: string) => bankContract?.inteligencia_modular.find((item) => normRole(item.modulo) === normRole(name));
      return {
        agenda: bankModuleIntelligence(findModule("AGENDA"), "Operacionais", fmtNumber(agendaOperacional)),
        comunicados: bankModuleIntelligence(findModule("COMUNICADOS"), "Ativos", fmtNumber(comunicadosAtivos)),
        metas: bankModuleIntelligence(findModule("METAS"), "Vermelhas", fmtNumber(metasCriticas)),
        territorios: bankModuleIntelligence(findModule("TERRITORIOS"), "Improdutivos", fmtNumber(territorioImprodutivos)),
        governanca: bankModuleIntelligence(findModule("GOVERNANCA"), "Avaliáveis", fmtNumber(aptosParaAnalise)),
        indicacoes: bankModuleIntelligence(findModule("INDICACOES"), "Pendentes", fmtNumber(indicacoesPendentes)),
        logs: bankModuleIntelligence(findModule("LOGS"), "Alertas", fmtNumber(totalAlertasLogados)),
      };
    },
    [
      agendaOperacional,
      comunicadosAtivos,
      metasCriticas,
      mediaExecucao,
      territorioImprodutivos,
      operadoresAbaixoMediaCriticos,
      aptosParaAnalise,
      producaoCritica,
      scoreOperacional,
      indicacoesPendentes,
      pastasAtivas,
      totalAlertasLogados,
      alertasAltaCriticidade,
      categoriasAlerta,
      bankContract,
    ]
  );

  const status = useMemo(() => {
    if (bankContract?.diagnostico_executivo) {
      return {
        label: bankContract.diagnostico_executivo.status.replaceAll("_", " "),
        tone: bankTone(bankContract.diagnostico_executivo.status),
        desc: bankContract.diagnostico_executivo.motivo,
      };
    }
    return executiveStatus({
        error,
        alertasAtivos,
        producaoCritica,
        metasCriticas,
        indicacoesPendentes,
        aptosParaAnalise,
      });
  }, [bankContract, error, alertasAtivos, producaoCritica, metasCriticas, indicacoesPendentes, aptosParaAnalise]);

  const heroCards = useMemo(
    () => [
      { label: "Alertas ativos", value: fmtNumber(alertasAtivos), tone: alertTone(alertasAtivos), to: "/logs" },
      { label: "Produção crítica", value: fmtNumber(producaoCritica), tone: alertTone(producaoCritica), to: "/governance" },
      { label: "Decisões pendentes", value: fmtNumber(indicacoesPendentes), tone: warnTone(indicacoesPendentes), to: "/indicacoes" },
      { label: "Status geral", value: status.label, tone: status.tone, to: "/governance" },
    ],
    [alertasAtivos, producaoCritica, indicacoesPendentes, status]
  );

  async function loadDashboard() {
    setLoading(true);
    setError(null);

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw new Error(`Sessão: ${sessionError.message}`);

      const session = sessionData.session;
      if (!session) {
        navigate("/login", { replace: true });
        return;
      }

      const { data: roleData, error: roleError } = await supabase
        .schema("gp")
        .from("role_assignments")
        .select("role,status")
        .eq("user_id", session.user.id)
        .eq("status", "ACTIVE");

      if (roleError) throw new Error(`Roles: ${roleError.message}`);
      setRoles(((roleData as RoleRow[] | null) || []).filter(Boolean));

      const [kpis, agenda, comunicados, metas, territorio, governanca, indicacoes, alertas] = await Promise.all([
        fetchSingleView("v_dashboard_kpis_executivos"),
        fetchSingleView("v_dashboard_agenda_executiva"),
        fetchSingleView("v_dashboard_comunicados_executivos"),
        fetchSingleView("v_dashboard_metas_executivas"),
        fetchSingleView("v_dashboard_territorio_executivo"),
        fetchSingleView("v_dashboard_governanca_executiva"),
        fetchSingleView("v_dashboard_indicacoes_executiva"),
        fetchSingleView("v_dashboard_alertas_executivos"),
      ]);

      setDashboard({ kpis, agenda, comunicados, metas, territorio, governanca, indicacoes, alertas });
      const { data: contractData, error: contractError } = await supabase.schema("gp").rpc("rpc_dashboard_executivo_v2");
      if (contractError) throw new Error(`Inteligência global: ${contractError.message}`);
      const parsedContract = contractData as unknown as DashboardBankContract;
      setBankContract(parsedContract);
      setBaseEstrategicaErro(null);
      try {
        setBaseEstrategica(await BasePoliticaService.resumoExecutivo());
      } catch (baseError) {
        setBaseEstrategica(null);
        setBaseEstrategicaErro(baseError instanceof Error ? baseError.message : "Resumo indisponível.");
      }
      setLastUpdatedAt(parsedContract.calculado_em || new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado ao carregar Dashboard Executiva.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="gp-dash-page">
        <div className="gp-dash-loading">
          <div className="gp-dash-loading__title">Dashboard Executiva GPV4</div>
          <div className="gp-dash-loading__text">Carregando cockpit executivo...</div>
        </div>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="gp-dash-page">
      <div className="gp-dash-shell">
        <header className="gp-hero">
          <div className="gp-hero__content">
            <div className="gp-hero__eyebrow">CENTRAL EXECUTIVA GPV4</div>
            <h1 className="gp-hero__title">Cockpit Executivo</h1>
            <p className="gp-hero__subtitle">
              Visão soberana de decisão. O painel aponta prioridade, risco e ação imediata com base nas views executivas oficiais.
            </p>

            <div className="gp-hero__roles">
              <span className="gp-role-pill">{rolePrincipal}</span>
              <span className="gp-role-pill">{canGovern ? "Governança liberada" : "Governança restrita"}</span>
            </div>

            <div className="gp-hero__meta">
              <span>Fonte: <b>inteligências independentes e visão global do banco</b></span>
              <span>Atualizado: <b>{fmtDateTime(lastUpdatedAt)}</b></span>
            </div>
          </div>

          <div className="gp-hero__status-grid">
            {heroCards.map((card) => (
              <button
                key={card.label}
                type="button"
                className={`gp-hero-status-card gp-hero-status-card--${card.tone}`}
                onClick={() => navigate(card.to)}
              >
                <div className="gp-hero-status-card__label">{card.label}</div>
                <div className="gp-hero-status-card__value">{card.value}</div>
              </button>
            ))}
          </div>
        </header>

        {error ? <div className="gp-alert-error">{error}</div> : null}

        <section className={`gp-section gp-section--status gp-section--${status.tone}`}>
          <div className="gp-section__head gp-section__head--status">
            <div>
              <div className="gp-status-kicker">STATUS EXECUTIVO</div>
              <h2>{status.label}</h2>
              <p>{status.desc}</p>
            </div>
            <button className="gp-btn gp-btn--primary" onClick={loadDashboard}>Atualizar</button>
          </div>
        </section>

        <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Central de Decisão</h2>
              <p>Indicadores para ação superior imediata.</p>
            </div>
          </div>

          <div className="gp-card-grid gp-card-grid--four">
            <ActionMetricCard title="Produção crítica" value={fmtNumber(producaoCritica)} desc="Operadores sem produção recente exigindo acompanhamento." tone={alertTone(producaoCritica)} action="Abrir Governança" onClick={() => navigate("/governance")} />
            <ActionMetricCard title="Pendências de indicação" value={fmtNumber(indicacoesPendentes)} desc="Indicações aguardando ativação ou decisão superior." tone={warnTone(indicacoesPendentes)} action="Abrir Indicações" onClick={() => navigate("/indicacoes")} />
            <ActionMetricCard title="Agenda operacional" value={fmtNumber(agendaOperacional)} desc="Itens operacionais vivos dentro da Agenda." tone={agendaOperacional > 0 ? "info" : "soft"} action="Abrir Agenda" onClick={() => navigate("/agenda")} />
            <ActionMetricCard title="Metas vermelhas" value={fmtNumber(metasCriticas)} desc="Metas críticas que exigem intervenção estratégica." tone={alertTone(metasCriticas)} action="Abrir Metas" onClick={() => navigate("/metas")} />
          </div>
        </section>

        <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Base Estratégica</h2>
              <p>Resumo global calculado no banco para leitura imediata dos superiores.</p>
            </div>
            <button className="gp-btn gp-btn--primary" onClick={() => navigate("/base-estrategica")}>Abrir Base Estratégica</button>
          </div>

          {baseEstrategicaErro ? (
            <div className="gp-alert-error">Base Estratégica indisponível: {baseEstrategicaErro}</div>
          ) : baseEstrategica ? (
            <div className="gp-card-grid gp-card-grid--four">
              <MetricCard title="Colaboradores públicos" value={fmtNumber(publicosBase.colaboradores as number | string | null)} desc="Cadastros públicos registrados no banco." tone="info" />
              <MetricCard title="Apoiadores públicos" value={fmtNumber(publicosBase.apoiadores as number | string | null)} desc="Cadastros públicos registrados no banco." tone="info" />
              <MetricCard title="Roles ativas" value={fmtNumber(internaBase.roles_ativas as number | string | null)} desc="Responsabilidades internas atualmente ativas." tone="info" />
              <MetricCard title="Eleitores cadastrados" value={fmtNumber(eleitoresBase.total as number | string | null)} desc="Dados de contato e projeção futura." tone="info" />
              <MetricCard title="Núcleos ativos" value={fmtNumber(nucleosBase.ativos as number | string | null)} desc="Bases territoriais ativas registradas." tone="info" />
              <MetricCard title="Cadastros em campo" value={fmtNumber(territorioBase.cadastros_feitos as number | string | null)} desc="Produção territorial comprovada no banco." tone="info" />
              <MetricCard title="Metas atrasadas" value={fmtNumber(territorioBase.metas_atrasadas as number | string | null)} desc="Metas territoriais fora do prazo registrado." tone={Number(territorioBase.metas_atrasadas || 0) > 0 ? "warn" : "ok"} />
              <MetricCard title="Núcleos sem responsável" value={fmtNumber(nucleosBase.sem_responsavel_local as number | string | null)} desc="Pontos que exigem decisão de organização." tone={Number(nucleosBase.sem_responsavel_local || 0) > 0 ? "warn" : "ok"} />
            </div>
          ) : (
            <div className="gp-attention-row gp-attention-row--soft">Sem dados registrados para o resumo da Base Estratégica.</div>
          )}
        </section>

        <section className="gp-section gp-section--attention">
          <div className="gp-section__head">
            <div>
              <h2>Exige Sua Atenção</h2>
              <p>Itens priorizados pelo cockpit a partir dos dados oficiais.</p>
            </div>
          </div>

          <div className="gp-attention-list">
            <AttentionRow tone={alertTone(producaoCritica)} title={`${fmtNumber(producaoCritica)} operador(es) sem produção crítica`} desc="Prioridade de acompanhamento humano e cobrança operacional." action="Ver Governança" onClick={() => navigate("/governance")} />
            <AttentionRow tone={warnTone(indicacoesPendentes)} title={`${fmtNumber(indicacoesPendentes)} indicação(ões) pendente(s)`} desc="Fluxos aguardando decisão superior para ativação ou revisão." action="Ver Indicações" onClick={() => navigate("/indicacoes")} />
            <AttentionRow tone={alertTone(metasCriticas)} title={`${fmtNumber(metasCriticas)} meta(s) vermelha(s)`} desc="Metas em situação crítica de execução estratégica." action="Ver Metas" onClick={() => navigate("/metas")} />
            <AttentionRow tone={territorioImprodutivos > 0 ? "warn" : "ok"} title={`${fmtNumber(territorioImprodutivos)} improdutivo(s) territoriais monitorados`} desc="Risco territorial consolidado pelas views oficiais de campo." action="Ver Territórios" onClick={() => navigate("/territorios")} />
          </div>
        </section>

        <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Alertas Executivos</h2>
              <p>Riscos consolidados para decisão superior.</p>
            </div>
          </div>

          <div className="gp-card-grid gp-card-grid--four">
            <ActionMetricCard title="Alta criticidade" value={fmtNumber(alertasAltaCriticidade)} desc="Alertas logados com criticidade alta ou crítica." tone={alertTone(alertasAltaCriticidade)} action="Abrir Logs" onClick={() => navigate("/logs")} />
            <ActionMetricCard title="Sem produção crítica" value={fmtNumber(producaoCritica)} desc="Operadores sem produção recente em estado crítico." tone={alertTone(producaoCritica)} action="Abrir Governança" onClick={() => navigate("/governance")} />
            <ActionMetricCard title="Abaixo da média" value={fmtNumber(operadoresAbaixoMediaCriticos)} desc="Operadores abaixo da média em condição crítica." tone={alertTone(operadoresAbaixoMediaCriticos)} action="Abrir Territórios" onClick={() => navigate("/territorios")} />
            <ActionMetricCard title="Categorias" value={fmtNumber(categoriasAlerta)} desc="Categorias distintas de alerta executivo." tone="info" action="Abrir Logs" onClick={() => navigate("/logs")} />
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Resumo dos Módulos</h2>
              <p>Cada módulo aprofunda a leitura executiva.</p>
            </div>
          </div>

          <div className="gp-shortcuts-grid">
            <ModuleCard tag="Núcleo operacional" title="Agenda, Missões e Eventos" intelligence={moduleIntelligence.agenda} to="/agenda" navigate={navigate} />
            <ModuleCard tag="Comunicação" title="Comunicados" intelligence={moduleIntelligence.comunicados} to="/comunicados" navigate={navigate} />
            <ModuleCard tag="Estratégia" title="Metas e Objetivos" intelligence={moduleIntelligence.metas} to="/metas" navigate={navigate} />
            <ModuleCard tag="Campo" title="Territórios" intelligence={moduleIntelligence.territorios} to="/territorios" navigate={navigate} />
            <ModuleCard tag="Inteligência humana" title="Governança" intelligence={moduleIntelligence.governanca} to="/governance" navigate={navigate} />
            <ModuleCard tag="Estrutura" title="Indicações" intelligence={moduleIntelligence.indicacoes} to="/indicacoes" navigate={navigate} />
            <ModuleCard tag="Auditoria" title="Logs" intelligence={moduleIntelligence.logs} to="/logs" navigate={navigate} />
          </div>
        </section>

        <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Indicadores de Apoio</h2>
              <p>Leitura complementar para acompanhamento superior.</p>
            </div>
          </div>

          <div className="gp-card-grid gp-card-grid--four">
            <MetricCard title="Aptos para análise" value={fmtNumber(aptosParaAnalise)} desc="Pessoas com sinal suficiente para triagem humana superior." tone={aptosParaAnalise > 0 ? "info" : "soft"} />
            <MetricCard title="Score operacional" value={fmtNumber(scoreOperacional)} desc="Pontuação operacional consolidada da camada humana." tone="info" />
            <MetricCard title="Pastas ativas" value={fmtNumber(pastasAtivas)} desc="Pastas estruturais disponíveis para governança." tone="info" />
            <MetricCard title="Média execução" value={fmtDecimal(mediaExecucao)} desc="Percentual médio consolidado das metas." tone="info" />
          </div>
        </section>
      </div>

      <style>{styles}</style>
    </div>
  );
}

function MetricCard({ title, value, desc, tone = "soft" }: { title: string; value: string; desc: string; tone?: CardTone }) {
  return (
    <div className={`gp-metric-card gp-metric-card--${tone}`}>
      <div className="gp-metric-card__title">{title}</div>
      <div className="gp-metric-card__value">{value}</div>
      <div className="gp-metric-card__desc">{desc}</div>
    </div>
  );
}

function ActionMetricCard({ title, value, desc, tone = "soft", action, onClick }: { title: string; value: string; desc: string; tone?: CardTone; action: string; onClick: () => void }) {
  return (
    <button className={`gp-metric-card gp-metric-card--clickable gp-metric-card--${tone}`} type="button" onClick={onClick}>
      <div className="gp-metric-card__title">{title}</div>
      <div className="gp-metric-card__value">{value}</div>
      <div className="gp-metric-card__desc">{desc}</div>
      <div className="gp-metric-card__action">{action}</div>
    </button>
  );
}

function AttentionRow({ tone, title, desc, action, onClick }: { tone: CardTone; title: string; desc: string; action: string; onClick: () => void }) {
  return (
    <button className={`gp-attention-row gp-attention-row--${tone}`} type="button" onClick={onClick}>
      <div>
        <div className="gp-attention-row__title">{title}</div>
        <div className="gp-attention-row__desc">{desc}</div>
      </div>
      <span className="gp-attention-row__action">{action}</span>
    </button>
  );
}

function ModuleCard({ tag, title, intelligence, to, navigate }: { tag: string; title: string; intelligence: ModuleIntelligence; to: string; navigate: ReturnType<typeof useNavigate> }) {
  return (
    <button className={`gp-module-card gp-module-card--${intelligence.tone}`} type="button" onClick={() => navigate(to)}>
      <span className="gp-module-card__tag">{tag}</span>
      <span className="gp-module-card__title">{title}</span>

      <div className="gp-module-card__reading">
        <div><b>Leitura:</b> {intelligence.situacao}</div>
        <div><b>Avaliação:</b> {intelligence.motivo}</div>
        <div><b>Condições:</b> {intelligence.impacto}</div>
        <div><b>Semáforos:</b> {intelligence.recomendacao}</div>
      </div>

      <div className="gp-module-card__main">
        <span>{intelligence.mainLabel}</span>
        <strong>{intelligence.mainValue}</strong>
      </div>
    </button>
  );
}

const styles = `
  .gp-dash-page {
    min-height: 100vh;
    background:
      radial-gradient(circle at top center, rgba(212,175,55,0.12), transparent 28%),
      linear-gradient(180deg, #0b1f2a 0%, #081821 100%);
    color: rgba(255,255,255,0.92);
    padding: 26px;
  }

  .gp-dash-shell {
    max-width: 1480px;
    margin: 0 auto;
  }

  .gp-dash-loading {
    max-width: 760px;
    margin: 120px auto 0;
    border-radius: 22px;
    padding: 28px;
    border: 1px solid rgba(212,175,55,0.24);
    background: rgba(0,0,0,0.26);
    box-shadow: 0 24px 80px rgba(0,0,0,0.45);
  }

  .gp-dash-loading__title {
    font-size: 32px;
    font-weight: 900;
    color: #d4af37;
  }

  .gp-dash-loading__text {
    margin-top: 10px;
    color: rgba(212,175,55,0.78);
  }

  .gp-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    justify-content: space-between;
    gap: 20px;
    align-items: flex-start;
    padding: 28px;
    border-radius: 26px;
    border: 1px solid rgba(212,175,55,0.26);
    background:
      linear-gradient(135deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01)),
      rgba(0,0,0,0.28);
    box-shadow: 0 24px 80px rgba(0,0,0,0.42);
    margin-bottom: 20px;
  }

  .gp-hero::before {
    content: "";
    position: absolute;
    inset: auto -80px -120px auto;
    width: 320px;
    height: 320px;
    border-radius: 999px;
    background: radial-gradient(circle, rgba(212,175,55,0.14), transparent 68%);
    pointer-events: none;
  }

  .gp-hero__content {
    position: relative;
    z-index: 1;
    flex: 1;
    min-width: 280px;
  }

  .gp-hero__eyebrow,
  .gp-status-kicker {
    color: rgba(212,175,55,0.72);
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 1.6px;
    text-transform: uppercase;
  }

  .gp-hero__title {
    margin: 8px 0 0;
    font-size: 42px;
    line-height: 1.05;
    font-weight: 950;
    color: #d4af37;
  }

  .gp-hero__subtitle {
    margin: 12px 0 0;
    max-width: 860px;
    color: rgba(212,175,55,0.82);
    font-size: 15px;
    line-height: 1.65;
  }

  .gp-hero__roles {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }

  .gp-role-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 34px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid rgba(212,175,55,0.34);
    background: rgba(212,175,55,0.08);
    color: #f4e5a6;
    font-weight: 900;
    font-size: 12px;
  }

  .gp-hero__meta {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    margin-top: 16px;
    color: rgba(255,255,255,0.82);
    font-size: 13px;
  }

  .gp-hero__status-grid {
    position: relative;
    z-index: 1;
    width: 430px;
    max-width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    flex-shrink: 0;
  }

  .gp-hero-status-card {
    text-align: left;
    cursor: pointer;
    border-radius: 16px;
    padding: 14px;
    border: 1px solid rgba(212,175,55,0.16);
    background: rgba(255,255,255,0.02);
    min-height: 92px;
    transition: 0.18s ease;
    color: inherit;
  }

  .gp-hero-status-card:hover {
    transform: translateY(-1px);
    border-color: rgba(212,175,55,0.46);
  }

  .gp-hero-status-card__label {
    color: rgba(255,255,255,0.62);
    font-size: 12px;
    font-weight: 900;
  }

  .gp-hero-status-card__value {
    margin-top: 10px;
    color: rgba(255,255,255,0.96);
    font-size: 22px;
    line-height: 1.25;
    font-weight: 950;
  }

  .gp-alert-error {
    margin-bottom: 18px;
    border-radius: 18px;
    border: 1px solid rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.09);
    color: #ffb3b3;
    padding: 14px 16px;
    font-weight: 800;
  }

  .gp-section {
    margin-bottom: 20px;
    border-radius: 24px;
    border: 1px solid rgba(212,175,55,0.18);
    background: rgba(0,0,0,0.22);
    box-shadow: 0 16px 50px rgba(0,0,0,0.26);
    padding: 22px;
  }

  .gp-section--command,
  .gp-section--attention {
    border-color: rgba(212,175,55,0.28);
    background:
      linear-gradient(180deg, rgba(212,175,55,0.06), rgba(255,255,255,0.02)),
      rgba(0,0,0,0.22);
  }

  .gp-section--critical {
    border-color: rgba(255,92,92,0.46);
    background: linear-gradient(180deg, rgba(255,92,92,0.12), rgba(255,255,255,0.02)), rgba(0,0,0,0.22);
  }

  .gp-section--danger {
    border-color: rgba(255,92,92,0.34);
    background: linear-gradient(180deg, rgba(255,92,92,0.08), rgba(255,255,255,0.02)), rgba(0,0,0,0.22);
  }

  .gp-section--warn {
    border-color: rgba(212,175,55,0.44);
  }

  .gp-section--ok {
    border-color: rgba(54,179,126,0.30);
  }

  .gp-section__head {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: end;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }

  .gp-section__head--status {
    margin-bottom: 0;
    align-items: center;
  }

  .gp-section__head h2 {
    margin: 0;
    font-size: 24px;
    font-weight: 950;
    color: #f4e5a6;
  }

  .gp-section__head p {
    margin: 4px 0 0;
    color: rgba(212,175,55,0.72);
    font-size: 13px;
  }

  .gp-btn {
    min-height: 46px;
    padding: 0 16px;
    border-radius: 12px;
    font-weight: 900;
    font-size: 13px;
    letter-spacing: 0.2px;
    cursor: pointer;
    transition: 0.18s ease;
  }

  .gp-btn--primary {
    border: 1px solid rgba(212,175,55,0.85);
    background: transparent;
    color: #d4af37;
    box-shadow: inset 0 0 0 1px rgba(212,175,55,0.12);
  }

  .gp-btn--primary:hover {
    background: #d4af37;
    color: #081821;
  }

  .gp-card-grid,
  .gp-shortcuts-grid {
    display: grid;
    gap: 14px;
  }

  .gp-card-grid--four {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .gp-shortcuts-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .gp-metric-card,
  .gp-module-card {
    text-align: left;
    border-radius: 20px;
    padding: 18px;
    border: 1px solid rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.02);
    color: inherit;
  }

  .gp-metric-card {
    min-height: 156px;
  }

  .gp-metric-card--clickable,
  .gp-module-card,
  .gp-attention-row {
    cursor: pointer;
    transition: 0.18s ease;
  }

  .gp-metric-card--clickable:hover,
  .gp-module-card:hover,
  .gp-attention-row:hover {
    transform: translateY(-1px);
    border-color: rgba(212,175,55,0.48);
    background: rgba(212,175,55,0.06);
  }

  .gp-metric-card__title {
    color: rgba(212,175,55,0.72);
    font-size: 12px;
    font-weight: 950;
    letter-spacing: 0.2px;
  }

  .gp-metric-card__value {
    margin-top: 12px;
    color: rgba(255,255,255,0.96);
    font-size: 38px;
    line-height: 1;
    font-weight: 950;
  }

  .gp-metric-card__desc {
    margin-top: 14px;
    color: rgba(255,255,255,0.64);
    font-size: 12px;
    line-height: 1.55;
  }

  .gp-metric-card__action {
    margin-top: 14px;
    color: #d4af37;
    font-size: 12px;
    font-weight: 950;
  }

  .gp-hero-status-card--ok,
  .gp-metric-card--ok,
  .gp-attention-row--ok {
    border-color: rgba(54,179,126,0.28);
    background: rgba(54,179,126,0.07);
  }

  .gp-hero-status-card--warn,
  .gp-metric-card--warn,
  .gp-attention-row--warn {
    border-color: rgba(212,175,55,0.42);
    background: rgba(212,175,55,0.09);
  }

  .gp-hero-status-card--danger,
  .gp-metric-card--danger,
  .gp-attention-row--danger {
    border-color: rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.08);
  }

  .gp-hero-status-card--critical,
  .gp-metric-card--critical,
  .gp-attention-row--critical {
    border-color: rgba(255,92,92,0.60);
    background:
      radial-gradient(circle at top right, rgba(255,92,92,0.16), transparent 48%),
      rgba(255,92,92,0.09);
    box-shadow: 0 0 0 1px rgba(255,92,92,0.08), 0 18px 50px rgba(0,0,0,0.24);
  }

  .gp-hero-status-card--info,
  .gp-metric-card--info,
  .gp-attention-row--info {
    border-color: rgba(95,160,255,0.26);
    background: rgba(95,160,255,0.07);
  }

  .gp-hero-status-card--soft,
  .gp-metric-card--soft,
  .gp-attention-row--soft {
    border-color: rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.02);
  }

  .gp-attention-list {
    display: grid;
    gap: 12px;
  }

  .gp-attention-row {
    width: 100%;
    display: flex;
    justify-content: space-between;
    gap: 18px;
    align-items: center;
    border-radius: 18px;
    padding: 16px 18px;
    color: inherit;
    text-align: left;
    border: 1px solid rgba(212,175,55,0.20);
  }

  .gp-attention-row__title {
    color: #f4e5a6;
    font-size: 16px;
    font-weight: 950;
  }

  .gp-attention-row__desc {
    margin-top: 6px;
    color: rgba(255,255,255,0.66);
    font-size: 12px;
    line-height: 1.5;
  }

  .gp-attention-row__action {
    color: #d4af37;
    font-size: 12px;
    font-weight: 950;
    white-space: nowrap;
  }

  .gp-module-card {
    min-height: 278px;
  }

  .gp-module-card__tag {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 24px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid rgba(212,175,55,0.34);
    color: #f4e5a6;
    font-size: 10px;
    font-weight: 950;
    letter-spacing: 0.4px;
    margin-bottom: 12px;
  }

  .gp-module-card__title {
    display: block;
    color: #f5f7fa;
    font-size: 18px;
    font-weight: 950;
  }

  .gp-module-card__reading {
    display: grid;
    gap: 7px;
    margin-top: 12px;
    color: rgba(212,175,55,0.72);
    font-size: 11.5px;
    line-height: 1.45;
  }

  .gp-module-card__reading b {
    color: #f4e5a6;
  }

  .gp-module-card--ok {
    border-color: rgba(54,179,126,0.28);
    background: rgba(54,179,126,0.045);
  }

  .gp-module-card--warn {
    border-color: rgba(212,175,55,0.42);
    background: rgba(212,175,55,0.075);
  }

  .gp-module-card--danger {
    border-color: rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.07);
  }

  .gp-module-card--critical {
    border-color: rgba(255,92,92,0.60);
    background:
      radial-gradient(circle at top right, rgba(255,92,92,0.14), transparent 48%),
      rgba(255,92,92,0.08);
  }

  .gp-module-card--info {
    border-color: rgba(95,160,255,0.26);
    background: rgba(95,160,255,0.055);
  }

  .gp-module-card--soft {
    border-color: rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.02);
  }

  .gp-module-card__main {
    margin-top: 18px;
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: end;
    color: rgba(255,255,255,0.72);
    font-size: 12px;
  }

  .gp-module-card__main strong {
    color: #f4e5a6;
    font-size: 26px;
    font-weight: 950;
  }

  @media (max-width: 1280px) {
    .gp-card-grid--four,
    .gp-shortcuts-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 980px) {
    .gp-hero {
      flex-direction: column;
    }

    .gp-hero__status-grid {
      width: 100%;
    }
  }

  @media (max-width: 720px) {
    .gp-dash-page {
      padding: 16px;
    }

    .gp-hero,
    .gp-section {
      padding: 18px;
    }

    .gp-card-grid--four,
    .gp-shortcuts-grid,
    .gp-hero__status-grid {
      grid-template-columns: 1fr;
    }

    .gp-hero__title {
      font-size: 34px;
    }

    .gp-attention-row {
      align-items: flex-start;
      flex-direction: column;
    }
  }
`;
