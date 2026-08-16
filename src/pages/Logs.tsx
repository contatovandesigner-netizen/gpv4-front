import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type NullableNumber = number | string | null | undefined;

type KpiRow = {
  status?: string | null;
  situacao?: string | null;
  health_status?: string | null;

  total_eventos?: NullableNumber;
  total_events?: NullableNumber;
  eventos?: NullableNumber;
  total?: NullableNumber;

  total_criticos?: NullableNumber;
  criticos?: NullableNumber;
  critical?: NullableNumber;

  total_high?: NullableNumber;
  total_alta?: NullableNumber;
  high?: NullableNumber;

  total_medium?: NullableNumber;
  total_media?: NullableNumber;
  medium?: NullableNumber;

  total_info?: NullableNumber;
  total_low?: NullableNumber;
  info?: NullableNumber;
  low?: NullableNumber;

  total_auth?: NullableNumber;
  auth?: NullableNumber;

  total_storage?: NullableNumber;
  storage?: NullableNumber;

  total_system?: NullableNumber;
  system?: NullableNumber;

  total_database?: NullableNumber;
  database?: NullableNumber;

  total_agenda?: NullableNumber;
  agenda?: NullableNumber;

  total_comunicados?: NullableNumber;
  comunicados?: NullableNumber;

  total_metas?: NullableNumber;
  metas?: NullableNumber;

  total_materiais?: NullableNumber;
  materiais?: NullableNumber;

  total_territorios?: NullableNumber;
  territorios?: NullableNumber;

  total_eleitores?: NullableNumber;
  eleitores?: NullableNumber;

  incidentes?: NullableNumber;
  total_incidentes?: NullableNumber;

  auth_anomalies?: NullableNumber;
  anomalias_auth?: NullableNumber;

  authorization_anomalies?: NullableNumber;
  anomalias_autorizacao?: NullableNumber;

  unstable_modules?: NullableNumber;
  modulos_instaveis?: NullableNumber;

  updated_at?: string | null;
  generated_at?: string | null;
};

type FunnelRow = {
  severity?: string | null;
  criticidade?: string | null;
  prioridade?: string | null;
  total?: NullableNumber;
  quantidade?: NullableNumber;
  count?: NullableNumber;
};

type AlertRow = {
  occurred_at?: string | null;
  occurred_at_sp?: string | null;
  event_type?: string | null;
  category?: string | null;
  severity?: string | null;
  criticidade?: string | null;
  module?: string | null;
  modulo?: string | null;
  entity_table?: string | null;
  message?: string | null;
  descricao?: string | null;
  action_level?: string | null;
};

type AnomalyRow = {
  occurred_at?: string | null;
  occurred_at_sp?: string | null;
  event_type?: string | null;
  category?: string | null;
  severity?: string | null;
  criticidade?: string | null;
  module?: string | null;
  modulo?: string | null;
  entity_table?: string | null;
  message?: string | null;
  descricao?: string | null;
  total?: NullableNumber;
  count?: NullableNumber;
  quantidade?: NullableNumber;
};

type ModuleRow = {
  module?: string | null;
  modulo?: string | null;
  entity_table?: string | null;
  total?: NullableNumber;
  incidentes?: NullableNumber;
  falhas?: NullableNumber;
  count?: NullableNumber;
  severity?: string | null;
  criticidade?: string | null;
  last_seen_at?: string | null;
  occurred_at?: string | null;
  occurred_at_sp?: string | null;
};

type LoadErrors = {
  kpis?: string;
  funil?: string;
  alertas?: string;
  autenticacao?: string;
  permissao?: string;
  modulos?: string;
};

const VIEW_KPIS = "v_logs_kpis_executivos";
const VIEW_FUNIL = "v_logs_funil_executivo";
const VIEW_ALERTAS = "v_logs_alertas_executivos";
const VIEW_AUTENTICACAO = "v_logs_anomalias_auth";
const VIEW_PERMISSAO = "v_logs_anomalias_autorizacao";
const VIEW_MODULOS = "v_logs_modulos_instaveis";

const categorias: Array<{ key: keyof ReturnType<typeof buildKpis>; label: string }> = [
  { key: "auth", label: "Autenticação" },
  { key: "storage", label: "Arquivos / Storage" },
  { key: "system", label: "Sistema" },
  { key: "database", label: "Banco de Dados" },
  { key: "governanca", label: "Governança" },
  { key: "authAnomalies", label: "Anomalias de autenticação" },
  { key: "authorizationAnomalies", label: "Anomalias de permissão" },
  { key: "unstableModules", label: "Módulos instáveis" },
];

function toNumber(value: NullableNumber): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function firstNumber(row: Record<string, unknown> | null | undefined, keys: string[]): number {
  if (!row) return 0;

  for (const key of keys) {
    const value = row[key] as NullableNumber;
    if (value !== null && value !== undefined) return toNumber(value);
  }

  return 0;
}

function firstText(row: Record<string, unknown> | null | undefined, keys: string[], fallback = "-"): string {
  if (!row) return fallback;

  for (const key of keys) {
    const value = row[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return fallback;
}

function fmtNumber(value?: NullableNumber) {
  return toNumber(value).toLocaleString("pt-BR");
}

function fmtDT(value?: string | null) {
  if (!value) return "-";

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";

  return d.toLocaleString("pt-BR");
}

function traduzirCategoria(value?: string | null) {
  const v = (value || "").toUpperCase().trim();

  const mapa: Record<string, string> = {
    AUTH: "Autenticação",
    STORAGE: "Arquivos",
    SYSTEM: "Sistema",
    DATABASE: "Banco de Dados",
    AGENDA: "Agenda",
    MISSION: "Agenda / Missões",
    MISSIONS: "Agenda / Missões",
    MISSAO: "Agenda / Missões",
    MISSÕES: "Agenda / Missões",
    COMUNICADOS: "Comunicados",
    METAS: "Metas",
    MATERIAIS: "Materiais",
    TERRITORIOS: "Territórios",
    TERRITÓRIOS: "Territórios",
    ELEITORES: "Eleitores",
    GOVERNANCA: "Governança",
    INDICACOES: "Indicações",
  };

  return mapa[v] || value || "Sistema";
}

function traduzirAcao(value?: string | null) {
  const v = (value || "").toUpperCase().trim();

  const mapa: Record<string, string> = {
    CREATE: "criação",
    UPDATE: "atualização",
    DELETE: "exclusão",
    READ: "leitura",
    DOWNLOAD: "download",
    UPLOAD: "upload",
    LOGIN: "entrada",
    RESET: "redefinição",
    PUBLISH: "publicação",
    ARCHIVE: "arquivamento",
    REGISTER: "cadastro",
    ACCESS: "acesso",
    HEALTH: "saúde estrutural",
  };

  return mapa[v] || v.toLowerCase();
}

function traduzirResultado(value?: string | null) {
  const v = (value || "").toUpperCase().trim();

  const mapa: Record<string, string> = {
    SUCCESS: "com sucesso",
    FAIL: "com falha",
    DENIED: "negado",
    WARNING: "com alerta",
  };

  return mapa[v] || v.toLowerCase();
}

function traduzirEvento(value?: string | null) {
  const v = (value || "").toUpperCase().trim();

  const mapa: Record<string, string> = {
    SYSTEM_HEALTH_SUCCESS: "Validação estrutural do sistema",
    AUTH_LOGIN_SUCCESS: "Entrada no sistema com sucesso",
    AUTH_LOGIN_FAIL: "Falha de entrada no sistema",
    AUTH_ACCESS_DENIED: "Acesso negado",
    AGENDA_CREATE_SUCCESS: "Agenda criada com sucesso",
    AGENDA_UPDATE_SUCCESS: "Agenda atualizada com sucesso",
    AGENDA_DELETE_SUCCESS: "Agenda excluída com sucesso",
    AGENDA_CREATE_FAIL: "Falha ao criar agenda",
    AGENDA_ACCESS_DENIED: "Acesso negado à agenda",
    AGENDA_MISSION_CREATE: "Missão criada na agenda",
    AGENDA_MISSION_UPDATE: "Missão atualizada na agenda",
    AGENDA_MISSION_VIEW: "Missão acessada",
    AGENDA_MISSION_ACCEPT: "Missão assumida",
    AGENDA_MISSION_PROGRESS: "Progresso de missão registrado",
    AGENDA_MISSION_COMPLETE: "Missão concluída",
    AGENDA_MISSION_SCORE_GRANTED: "Pontuação de missão concedida",
    PUBLIC_MISSION_VIEW: "Missão pública acessada",
    PUBLIC_MISSION_ACCEPT: "Missão pública assumida",
    PUBLIC_MISSION_COMPLETE: "Missão pública concluída",
    PUBLIC_MISSION_SCORE_GRANTED: "Pontuação de missão pública concedida",
    MISSION_VIEW: "Missão acessada",
    MISSION_ACCEPT: "Missão assumida",
    MISSION_PROGRESS: "Progresso de missão registrado",
    MISSION_COMPLETE: "Missão concluída",
    MISSION_SCORE_GRANTED: "Pontuação de missão concedida",
    COMUNICADO_CREATE_SUCCESS: "Comunicado criado com sucesso",
    COMUNICADO_PUBLISH_SUCCESS: "Comunicado publicado com sucesso",
    COMUNICADO_ACCESS_DENIED: "Acesso negado a comunicado",
    META_CREATE_SUCCESS: "Meta criada com sucesso",
    META_UPDATE_SUCCESS: "Meta atualizada com sucesso",
    ELEITOR_CREATE_SUCCESS: "Eleitor cadastrado com sucesso",
    ELEITOR_UPDATE_SUCCESS: "Eleitor atualizado com sucesso",
    STORAGE_UPLOAD_SUCCESS: "Arquivo enviado com sucesso",
    STORAGE_UPLOAD_FAIL: "Falha no envio de arquivo",

    // Legado visual apenas para leitura de registros antigos de teste.
    ELEITOR_CREATE: "Cadastro de eleitor legado",
    ELEITOR_UPDATE: "Atualização de eleitor legado",
    AUTH_LOGIN: "Entrada no sistema legada",
    AUTH_ERROR: "Falha de autenticação legada",
    STORAGE_ERROR: "Falha em arquivos legada",
    DATABASE_ERROR: "Falha no banco de dados legada",
    AGENDA_CREATE: "Criação de agenda legada",
    AGENDA_UPDATE: "Atualização de agenda legada",
    COMUNICADO_CREATE: "Criação de comunicado legada",
    META_CREATE: "Criação de meta legada",
  };

  if (mapa[v]) return mapa[v];

  const parts = v.split("_");
  if (parts.length >= 3) {
    const result = parts[parts.length - 1];
    const action = parts[parts.length - 2];
    const module = parts.slice(0, -2).join("_");

    return `${traduzirCategoria(module)} — ${traduzirAcao(action)} ${traduzirResultado(result)}`;
  }

  return traduzirCategoria(value) || "Ocorrência registrada";
}

function traduzirModulo(value?: string | null) {
  const v = (value || "").toLowerCase().trim();

  const mapa: Record<string, string> = {
    gp_eleitores: "Eleitores",
    gp_agenda: "Agenda",
    agenda: "Agenda",
    mission: "Agenda",
    missions: "Agenda",
    missao: "Agenda",
    "missões": "Agenda",
    gp_agenda_assets: "Anexos da agenda",
    gp_materials: "Materiais",
    gp_metas: "Metas",
    gp_comunicados: "Comunicados",
    gp_event_log: "Logs do sistema",
    gp_territorios: "Territórios",
    gp_bairros: "Bairros",
    gp_condominios: "Condomínios",
    gp_area_rural: "Áreas rurais",
    role_assignments: "Indicações e cargos",
    users_profile: "Perfis internos",
    storage: "Arquivos",
    auth: "Autenticação",
    database: "Banco de Dados",
    system: "Sistema",
    governanca: "Governança",
    indicacoes: "Indicações",
  };

  return mapa[v] || value || "Sistema";
}

function normalizeSeverity(value?: string | null) {
  const v = (value || "").toUpperCase().trim();

  if (v.includes("CRITICAL") || v.includes("CRÍTICO") || v.includes("CRITICO")) return "Crítico";
  if (v.includes("HIGH") || v.includes("ALTO") || v.includes("ALTA")) return "Alta prioridade";
  if (v.includes("MEDIUM") || v.includes("MÉDIO") || v.includes("MEDIO") || v.includes("MÉDIA") || v.includes("MEDIA")) return "Prioridade média";

  return "Informativo";
}

function severityStyle(value?: string | null) {
  const sev = normalizeSeverity(value);

  if (sev === "Crítico") {
    return {
      label: "Crítico",
      border: "rgba(255, 92, 92, 0.42)",
      bg: "rgba(255, 92, 92, 0.12)",
      color: "#FFB0B0",
    };
  }

  if (sev === "Alta prioridade") {
    return {
      label: "Alta prioridade",
      border: "rgba(255, 185, 92, 0.42)",
      bg: "rgba(255, 185, 92, 0.12)",
      color: "#FFD59B",
    };
  }

  if (sev === "Prioridade média") {
    return {
      label: "Prioridade média",
      border: "rgba(95,160,255,0.34)",
      bg: "rgba(95,160,255,0.10)",
      color: "#A9C8FF",
    };
  }

  return {
    label: "Informativo",
    border: "rgba(54,179,126,0.28)",
    bg: "rgba(54,179,126,0.08)",
    color: "#A7F3C7",
  };
}

function classifyAlert(row: AlertRow) {
  const severity = normalizeSeverity(row.severity || row.criticidade);
  const action = (row.action_level || "").toUpperCase();

  if (severity === "Crítico" || action.includes("IMEDIATA") || action.includes("IMMEDIATE")) return "acao";
  if (severity === "Alta prioridade" || action.includes("INVESTIGAR")) return "investigar";

  return "monitorar";
}

function buildKpis(row: KpiRow | null) {
  const source = (row || {}) as Record<string, unknown>;

  return {
    status: firstText(source, ["status", "health_status", "situacao"], "Operacional"),
    totalEventos: firstNumber(source, ["total_eventos", "total_events", "eventos", "total"]),
    criticos: firstNumber(source, ["total_criticos", "criticos", "critical"]),
    alta: firstNumber(source, ["total_high", "total_alta", "high"]),
    media: firstNumber(source, ["total_medium", "total_media", "medium"]),
    informativo: firstNumber(source, ["total_info", "total_low", "info", "low"]),
    incidentes: firstNumber(source, ["incidentes", "total_incidentes"]),
    auth: firstNumber(source, ["total_auth", "auth"]),
    agenda: firstNumber(source, ["total_agenda", "agenda"]),
    comunicados: firstNumber(source, ["total_comunicados", "comunicados"]),
    metas: firstNumber(source, ["total_metas", "metas"]),
    materiais: firstNumber(source, ["total_materiais", "materiais"]),
    territorios: firstNumber(source, ["total_territorios", "territorios"]),
    eleitores: firstNumber(source, ["total_eleitores", "eleitores"]),
    storage: firstNumber(source, ["total_storage", "storage"]),
    system: firstNumber(source, ["total_system", "system"]),
    database: firstNumber(source, ["total_database", "database"]),
    governanca: firstNumber(source, ["total_governanca", "governanca"]),
    indicacoes: firstNumber(source, ["total_indicacoes", "indicacoes"]),
    authAnomalies: firstNumber(source, ["auth_anomalies", "anomalias_auth", "total_auth_anomalies"]),
    authorizationAnomalies: firstNumber(source, ["authorization_anomalies", "anomalias_autorizacao", "total_authorization_anomalies"]),
    unstableModules: firstNumber(source, ["unstable_modules", "modulos_instaveis", "total_modulos_instaveis"]),
  };
}

export default function Logs() {
  const navigate = useNavigate();

  const [kpiRow, setKpiRow] = useState<KpiRow | null>(null);
  const [funil, setFunil] = useState<FunnelRow[]>([]);
  const [alertas, setAlertas] = useState<AlertRow[]>([]);
  const [authAnomalies, setAuthAnomalies] = useState<AnomalyRow[]>([]);
  const [authzAnomalies, setAuthzAnomalies] = useState<AnomalyRow[]>([]);
  const [modules, setModules] = useState<ModuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<LoadErrors>({});

  async function load() {
    setLoading(true);
    setErrors({});

    const [kpisRes, funilRes, alertasRes, authRes, authzRes, modulesRes] = await Promise.all([
      supabase.schema("gp").from(VIEW_KPIS).select("*").limit(1).maybeSingle(),
      supabase.schema("gp").from(VIEW_FUNIL).select("*").limit(12),
      supabase.schema("gp").from(VIEW_ALERTAS).select("*").limit(12),
      supabase.schema("gp").from(VIEW_AUTENTICACAO).select("*").limit(8),
      supabase.schema("gp").from(VIEW_PERMISSAO).select("*").limit(8),
      supabase.schema("gp").from(VIEW_MODULOS).select("*").limit(8),
    ]);

    const nextErrors: LoadErrors = {};

    if (kpisRes.error) nextErrors.kpis = `Resumo executivo: ${kpisRes.error.message}`;
    if (funilRes.error) nextErrors.funil = `Funil de prioridade: ${funilRes.error.message}`;
    if (alertasRes.error) nextErrors.alertas = `Alertas executivos: ${alertasRes.error.message}`;
    if (authRes.error) nextErrors.autenticacao = `Falhas de autenticação: ${authRes.error.message}`;
    if (authzRes.error) nextErrors.permissao = `Permissões e acessos: ${authzRes.error.message}`;
    if (modulesRes.error) nextErrors.modulos = `Infraestrutura em atenção: ${modulesRes.error.message}`;

    setKpiRow((kpisRes.data as KpiRow) || null);
    setFunil((funilRes.data as FunnelRow[]) || []);
    setAlertas((alertasRes.data as AlertRow[]) || []);
    setAuthAnomalies((authRes.data as AnomalyRow[]) || []);
    setAuthzAnomalies((authzRes.data as AnomalyRow[]) || []);
    setModules((modulesRes.data as ModuleRow[]) || []);
    setErrors(nextErrors);
    setUpdatedAt(new Date().toISOString());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const kpis = useMemo(() => buildKpis(kpiRow), [kpiRow]);

  const funilCalculado = useMemo(() => {
    const base = {
      critico: kpis.criticos,
      alta: kpis.alta,
      media: kpis.media,
      informativo: kpis.informativo,
    };

    for (const item of funil) {
      const label = normalizeSeverity(item.severity || item.criticidade || item.prioridade);
      const total = firstNumber(item as Record<string, unknown>, ["total", "quantidade", "count"]);

      if (label === "Crítico") base.critico = total;
      if (label === "Alta prioridade") base.alta = total;
      if (label === "Prioridade média") base.media = total;
      if (label === "Informativo") base.informativo = total;
    }

    const total = base.critico + base.alta + base.media + base.informativo;

    return [
      { label: "Crítico", value: base.critico, total, tone: "danger" as const },
      { label: "Alta prioridade", value: base.alta, total, tone: "warn" as const },
      { label: "Prioridade média", value: base.media, total, tone: "info" as const },
      { label: "Informativo", value: base.informativo, total, tone: undefined },
    ];
  }, [funil, kpis]);

  const funilTotal = useMemo(() => {
    return funilCalculado.reduce((acc, item) => acc + toNumber(item.value), 0);
  }, [funilCalculado]);

  const moduleKpis = useMemo(() => {
    const base = [
      { label: "Autenticação", value: kpis.auth, meta: "Eventos de entrada, sessão, falhas de login e controle de acesso." },
      { label: "Arquivos / Storage", value: kpis.storage, meta: "Falhas, inconsistências e eventos estruturais de upload/download." },
      { label: "Sistema", value: kpis.system, meta: "Eventos de saúde estrutural, estabilidade e execução do sistema." },
      { label: "Banco de Dados", value: kpis.database, meta: "Falhas, exceções, bloqueios e inconsistências técnicas de banco." },
      { label: "Governança", value: kpis.governanca, meta: "Eventos vinculados a regras, auditoria e estrutura institucional." },
      { label: "Anomalias de autenticação", value: kpis.authAnomalies, meta: "Tentativas suspeitas, falhas recorrentes e comportamento anormal de entrada." },
      { label: "Anomalias de permissão", value: kpis.authorizationAnomalies, meta: "Acessos negados, bloqueios e tentativas fora da autorização." },
      { label: "Módulos instáveis", value: kpis.unstableModules, meta: "Áreas com recorrência técnica, falha ou instabilidade detectada." },
    ];

    return [...base].sort((a, b) => toNumber(b.value) - toNumber(a.value));
  }, [kpis]);

  const destaqueOperacional = useMemo(() => {
    const ativo = moduleKpis.find((item) => toNumber(item.value) > 0);

    if (!ativo) {
      return {
        title: "Sem atividade modular concentrada",
        description: "Nenhuma área apresenta concentração relevante de eventos neste momento.",
      };
    }

    return {
      title: `${ativo.label} concentra a maior atividade`,
      description: `${fmtNumber(ativo.value)} ocorrência(s) registrada(s) para leitura executiva.`,
    };
  }, [moduleKpis]);

  const alertGroups = useMemo(() => {
    return {
      acao: alertas.filter((item) => classifyAlert(item) === "acao").slice(0, 4),
      investigar: alertas.filter((item) => classifyAlert(item) === "investigar").slice(0, 4),
      monitorar: alertas.filter((item) => classifyAlert(item) === "monitorar").slice(0, 4),
    };
  }, [alertas]);

  const hasErrors = Object.keys(errors).length > 0;

  if (loading) {
    return (
      <div className="gp-dash-page">
        <div className="gp-dash-shell">
          <div className="gp-dash-loading">
            <div className="gp-dash-loading__title">Centro Executivo de Logs</div>
            <div className="gp-dash-loading__text">Carregando leitura executiva do módulo...</div>
          </div>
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
            <div className="gp-hero__eyebrow">AUDITORIA EXECUTIVA / INTELIGÊNCIA MODULAR</div>
            <h1 className="gp-hero__title">Centro Executivo de Logs</h1>
            <p className="gp-hero__subtitle">
              Painel de saúde estrutural dos módulos, rastreabilidade institucional, falhas, eventos sensíveis, bloqueios de acesso e inconsistências estruturais.
              Logs não medem produtividade humana, metas políticas, ranking operacional ou volume de cadastros.
            </p>

            <div className="gp-hero__actions">
              <button
                className="gp-btn gp-btn--ghost"
                onClick={() => navigate("/dashboard")}
              >
                Voltar ao Dashboard
              </button>
              <button className="gp-btn gp-btn--solid" onClick={load} disabled={loading}>
                Atualizar leitura
              </button>
              <button className="gp-btn gp-btn--solid" onClick={() => navigate("/logs/consulta")}>
                Abrir consulta
              </button>
            </div>

            <div className="gp-hero__meta">
              <span>
                Modo: <b>Leitura executiva</b>
              </span>
              <span>
                Acesso: <b>Superiores autorizados</b>
              </span>
              <span>
                Atualizado: <b>{fmtDT(updatedAt || kpiRow?.updated_at || kpiRow?.generated_at)}</b>
              </span>
              <span>
                Motor: <b>Auditoria institucional ativa</b>
              </span>
            </div>
          </div>

          <div className="gp-hero__status-grid">
            <div className={`gp-hero-status-card ${hasErrors ? "gp-hero-status-card--warn" : "gp-hero-status-card--ok"}`}>
              <div className="gp-hero-status-card__label">Status do módulo</div>
              <div className="gp-hero-status-card__value">{hasErrors ? "Atenção" : kpis.status}</div>
            </div>

            <div className="gp-hero-status-card gp-hero-status-card--danger">
              <div className="gp-hero-status-card__label">Críticos</div>
              <div className="gp-hero-status-card__value">{fmtNumber(kpis.criticos)}</div>
            </div>

            <div className="gp-hero-status-card gp-hero-status-card--warn">
              <div className="gp-hero-status-card__label">Incidentes</div>
              <div className="gp-hero-status-card__value">{fmtNumber(kpis.incidentes)}</div>
            </div>

            <div className="gp-hero-status-card gp-hero-status-card--info">
              <div className="gp-hero-status-card__label">Módulos em atenção</div>
              <div className="gp-hero-status-card__value">{fmtNumber(kpis.unstableModules || modules.length)}</div>
            </div>
          </div>
        </header>

        {hasErrors && (
          <section className="gp-error-panel">
            <strong>Falha parcial de leitura nas áreas monitoradas.</strong>
            <div className="gp-error-list">
              {Object.entries(errors).map(([key, value]) => (
                <div key={key}>{value}</div>
              ))}
            </div>
          </section>
        )}

        <section className="gp-contract-panel">
          <div className="gp-contract-panel__head">
            <div>
              <h2>Motor institucional de auditoria</h2>
              <p>Rastreabilidade contínua dos eventos estruturais com leitura executiva protegida.</p>
            </div>
          </div>

          <div className="gp-contract-grid">
            <div className="gp-contract-card">
              <span>Rastreabilidade</span>
              <strong>Eventos estruturais auditáveis</strong>
              <small>Ocorrências registradas para inteligência institucional.</small>
            </div>

            <div className="gp-contract-card">
              <span>Monitoramento</span>
              <strong>Saúde dos módulos e acessos</strong>
              <small>Foco em estabilidade, segurança e integridade operacional.</small>
            </div>

            <div className="gp-contract-card">
              <span>Segurança</span>
              <strong>Eventos autenticados e controlados</strong>
              <small>Leitura destinada à supervisão autorizada.</small>
            </div>

            <div className="gp-contract-card">
              <span>Escopo</span>
              <strong>Painel executivo institucional</strong>
              <small>Separado de produtividade humana, ranking operacional, metas políticas e volume de cadastros.</small>
            </div>
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head gp-section__head--with-action">
            <div>
              <h2>Resumo Executivo estrutural</h2>
              <p>Leitura executiva apenas de saúde técnica, segurança, governança e instabilidade.</p>
            </div>

            <div className="gp-executive-chip">
              <span>Área mais ativa</span>
              <b>{destaqueOperacional.title}</b>
              <small>{destaqueOperacional.description}</small>
            </div>
          </div>

          <div className="gp-kpi-grid gp-kpi-grid--modules">
            {moduleKpis.map((item) => (
              <KpiCard
                key={item.label}
                label={item.label}
                value={item.value}
                meta={item.meta}
                tone={toNumber(item.value) >= 10 ? "warn" : toNumber(item.value) > 0 ? "info" : undefined}
              />
            ))}
          </div>
        </section>

        {funilTotal > 0 && (
          <section className="gp-section">
            <div className="gp-section__head">
              <div>
                <h2>Funil de Prioridade</h2>
                <p>Distribuição dos eventos classificados por nível de atenção.</p>
              </div>
            </div>

            <div className="gp-funnel-grid">
              {funilCalculado.map((item) => (
                <FunnelStep key={item.label} label={item.label} value={item.value} total={item.total} tone={item.tone} />
              ))}
            </div>
          </section>
        )}

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Áreas Estruturais Monitoradas</h2>
              <p>Distribuição executiva sem misturar produção operacional ou cadastros de campo.</p>
            </div>
          </div>

          <div className="gp-category-grid">
            {categorias.map((item) => (
              <CategoryCard key={item.label} label={item.label} value={kpis[item.key] as NullableNumber} />
            ))}
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Alertas Executivos</h2>
              <p>Leitura separada por ação imediata, investigação e monitoramento.</p>
            </div>
          </div>

          <div className="gp-alert-grid">
            <AlertColumn title="Ação imediata" items={alertGroups.acao} empty="Nenhum incidente crítico ativo nas últimas 24h." />
            <AlertColumn title="Investigar" items={alertGroups.investigar} empty="Nenhuma investigação pendente no momento." />
            <AlertColumn title="Monitorar" items={alertGroups.monitorar} empty="Nenhum evento ativo em monitoramento." />
          </div>
        </section>

        <section className="gp-section gp-two-col">
          <div>
            <div className="gp-section__head gp-section__head--compact">
              <div>
                <h2>Autenticação</h2>
                <p>Falhas, repetição de tentativa e comportamento suspeito de entrada.</p>
              </div>
            </div>
            <AnomalyList items={authAnomalies} empty="Nenhuma falha de autenticação encontrada." />
          </div>

          <div>
            <div className="gp-section__head gp-section__head--compact">
              <div>
                <h2>Permissões e Acessos</h2>
                <p>Bloqueios, tentativas indevidas e acesso fora do permitido.</p>
              </div>
            </div>
            <AnomalyList items={authzAnomalies} empty="Nenhuma ocorrência de permissão encontrada." />
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Infraestrutura em Atenção</h2>
              <p>Módulos com falha, acesso negado, recorrência técnica ou instabilidade registrada.</p>
            </div>
          </div>

          <ModuleList items={modules} />
        </section>

        <section className="gp-section">
          <div className="gp-section__head gp-section__head--with-action">
            <div>
              <h2>Consulta Controlada de Registros</h2>
              <p>A lista detalhada fica em tela separada para manter o painel leve e seguro em campo.</p>
            </div>

            <button className="gp-btn gp-btn--solid" onClick={() => navigate("/logs/consulta")}>
              Abrir consulta
            </button>
          </div>
        </section>
      </div>

      <style>{styles}</style>
    </div>
  );
}

function KpiCard({ label, value, meta, tone }: { label: string; value: NullableNumber; meta: string; tone?: "danger" | "warn" | "info" }) {
  return (
    <div className={`gp-kpi-card ${tone ? `gp-kpi-card--${tone}` : ""}`}>
      <div className="gp-kpi-card__label">{label}</div>
      <div className="gp-kpi-card__value">{fmtNumber(value)}</div>
      <div className="gp-kpi-card__meta">{meta}</div>
    </div>
  );
}

function FunnelStep({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: NullableNumber;
  total: number;
  tone?: "danger" | "warn" | "info";
}) {
  const current = toNumber(value);
  const percent = total > 0 ? Math.round((current / total) * 100) : 0;

  return (
    <div className={`gp-funnel-step ${tone ? `gp-funnel-step--${tone}` : ""}`}>
      <div className="gp-funnel-step__label">{label}</div>
      <div className="gp-funnel-step__value">{fmtNumber(value)}</div>
      <div className="gp-funnel-step__percent">{percent}% do total classificado</div>
    </div>
  );
}

function CategoryCard({ label, value }: { label: string; value: NullableNumber }) {
  const total = toNumber(value);
  const status = total === 0 ? "Sem eventos" : total >= 10 ? "Em atenção" : "Saudável";

  return (
    <div className="gp-category-card">
      <span>{label}</span>
      <b>{status}</b>
      <small>{total > 0 ? `${fmtNumber(total)} ocorrência(s)` : "Nenhuma ocorrência registrada"}</small>
    </div>
  );
}

function AlertColumn({ title, items, empty }: { title: string; items: AlertRow[]; empty: string }) {
  return (
    <div className="gp-alert-column">
      <div className="gp-alert-column__title">{title}</div>

      {items.length === 0 ? (
        <div className="gp-empty gp-empty--small">{empty}</div>
      ) : (
        <div className="gp-card-list">
          {items.map((item, index) => {
            const sev = severityStyle(item.severity || item.criticidade);
            const titleText = traduzirEvento(item.event_type || item.category);
            const moduleText = traduzirModulo(item.module || item.modulo || item.entity_table);

            return (
              <div className="gp-mini-card" key={`${title}-${item.occurred_at || index}`}>
                <div className="gp-mini-card__top">
                  <strong>{titleText}</strong>
                  <span style={{ borderColor: sev.border, background: sev.bg, color: sev.color }}>{sev.label}</span>
                </div>
                <p>{item.message || item.descricao || `Ocorrência registrada em ${moduleText}.`}</p>
                <small>{fmtDT(item.occurred_at_sp || item.occurred_at)}</small>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AnomalyList({ items, empty }: { items: AnomalyRow[]; empty: string }) {
  if (items.length === 0) return <div className="gp-empty">{empty}</div>;

  return (
    <div className="gp-card-list">
      {items.slice(0, 6).map((item, index) => {
        const sev = severityStyle(item.severity || item.criticidade);
        const amount = firstNumber(item as Record<string, unknown>, ["total", "count", "quantidade"]);
        const titleText = traduzirEvento(item.event_type || item.category);
        const moduleText = traduzirModulo(item.module || item.modulo || item.entity_table);

        return (
          <div className="gp-mini-card" key={`${item.event_type || item.category || "ocorrencia"}-${index}`}>
            <div className="gp-mini-card__top">
              <strong>{titleText}</strong>
              <span style={{ borderColor: sev.border, background: sev.bg, color: sev.color }}>{sev.label}</span>
            </div>
            <p>{item.message || item.descricao || `Ocorrência registrada em ${moduleText}.`}</p>
            <div className="gp-mini-card__meta">
              <small>{fmtDT(item.occurred_at_sp || item.occurred_at)}</small>
              {amount > 0 && <small>Qtd: {fmtNumber(amount)}</small>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ModuleList({ items }: { items: ModuleRow[] }) {
  if (items.length === 0) return <div className="gp-empty">Nenhum módulo em atenção no momento.</div>;

  return (
    <div className="gp-module-grid">
      {items.slice(0, 8).map((item, index) => {
        const sev = severityStyle(item.severity || item.criticidade);
        const total = firstNumber(item as Record<string, unknown>, ["incidentes", "falhas", "total", "count"]);
        const moduleText = traduzirModulo(item.module || item.modulo || item.entity_table);

        return (
          <div className="gp-module-card" key={`${moduleText}-${index}`}>
            <div className="gp-module-card__top">
              <strong>{moduleText}</strong>
              <span className="gp-pill" style={{ borderColor: sev.border, background: sev.bg, color: sev.color }}>
                {sev.label}
              </span>
            </div>
            <div className="gp-module-card__value">{fmtNumber(total)}</div>
            <small>Último registro: {fmtDT(item.last_seen_at || item.occurred_at_sp || item.occurred_at)}</small>
          </div>
        );
      })}
    </div>
  );
}

const styles = `
  .gp-dash-page {
    min-height: 100vh;
    background:
      radial-gradient(circle at top center, rgba(212,175,55,0.12), transparent 28%),
      linear-gradient(180deg, #061a18 0%, #071f1c 46%, #061715 100%);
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
      linear-gradient(135deg, rgba(255,255,255,0.025), rgba(255,255,255,0.01)),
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

  .gp-hero__eyebrow {
    color: rgba(212,175,55,0.72);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1.6px;
  }

  .gp-hero__title {
    margin: 8px 0 0;
    font-size: 42px;
    line-height: 1.05;
    font-weight: 900;
    color: #d4af37;
  }

  .gp-hero__subtitle {
    margin: 12px 0 0;
    max-width: 900px;
    color: rgba(244,229,166,0.82);
    font-size: 15px;
    line-height: 1.65;
  }

  .gp-hero__actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin-top: 16px;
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
    width: 380px;
    max-width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    flex-shrink: 0;
  }

  .gp-hero-status-card {
    border-radius: 16px;
    padding: 14px;
    border: 1px solid rgba(212,175,55,0.16);
    background: rgba(255,255,255,0.02);
    min-height: 92px;
  }

  .gp-hero-status-card__label {
    color: rgba(255,255,255,0.60);
    font-size: 12px;
    font-weight: 700;
  }

  .gp-hero-status-card__value {
    margin-top: 10px;
    color: rgba(255,255,255,0.96);
    font-size: 18px;
    line-height: 1.25;
    font-weight: 900;
  }

  .gp-hero-status-card--ok {
    border-color: rgba(54,179,126,0.22);
    background: rgba(54,179,126,0.06);
  }

  .gp-hero-status-card--warn {
    border-color: rgba(255,185,92,0.24);
    background: rgba(255,185,92,0.07);
  }

  .gp-hero-status-card--danger {
    border-color: rgba(255,92,92,0.24);
    background: rgba(255,92,92,0.07);
  }

  .gp-hero-status-card--info {
    border-color: rgba(95,160,255,0.22);
    background: rgba(95,160,255,0.06);
  }

  .gp-btn {
    min-height: 46px;
    padding: 0 16px;
    border-radius: 12px;
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.2px;
    cursor: pointer;
    transition: 0.18s ease;
  }

  .gp-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .gp-btn--ghost {
    border: 1px solid rgba(212,175,55,0.32);
    background: rgba(255,255,255,0.02);
    color: #d4af37;
  }

  .gp-btn--solid {
    border: 1px solid rgba(212,175,55,0.38);
    background: rgba(212,175,55,0.16);
    color: #f4e5a6;
  }

  .gp-btn:hover:not(:disabled) {
    border-color: rgba(212,175,55,0.54);
    background: rgba(212,175,55,0.08);
  }

  .gp-error-panel {
    margin-bottom: 18px;
    border-radius: 18px;
    border: 1px solid rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.09);
    color: #ffb3b3;
    padding: 14px 16px;
    font-weight: 700;
  }

  .gp-error-list {
    margin-top: 10px;
    display: grid;
    gap: 6px;
    color: rgba(255,220,220,0.92);
    font-size: 12px;
    font-weight: 600;
  }

  .gp-contract-panel {
    margin-bottom: 20px;
    border-radius: 24px;
    border: 1px solid rgba(54,179,126,0.22);
    background:
      linear-gradient(135deg, rgba(54,179,126,0.08), rgba(212,175,55,0.035)),
      rgba(0,0,0,0.22);
    box-shadow: 0 16px 50px rgba(0,0,0,0.24);
    padding: 22px;
  }

  .gp-contract-panel__head {
    margin-bottom: 14px;
  }

  .gp-contract-panel__head h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 900;
    color: #f4e5a6;
  }

  .gp-contract-panel__head p {
    margin: 4px 0 0;
    color: rgba(255,255,255,0.68);
    font-size: 13px;
  }

  .gp-contract-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .gp-contract-card {
    border-radius: 18px;
    border: 1px solid rgba(54,179,126,0.20);
    background: rgba(0,0,0,0.20);
    padding: 14px;
    min-height: 112px;
  }

  .gp-contract-card span {
    display: block;
    color: rgba(54,179,126,0.88);
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .gp-contract-card strong {
    display: block;
    margin-top: 10px;
    color: rgba(255,255,255,0.94);
    font-size: 13px;
    line-height: 1.45;
  }

  .gp-contract-card small {
    display: block;
    margin-top: 8px;
    color: rgba(255,255,255,0.56);
    font-size: 11px;
    line-height: 1.45;
  }

  .gp-section {
    margin-bottom: 20px;
    border-radius: 24px;
    border: 1px solid rgba(212,175,55,0.18);
    background: rgba(0,0,0,0.22);
    box-shadow: 0 16px 50px rgba(0,0,0,0.26);
    padding: 22px;
  }

  .gp-section__head {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: end;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }

  .gp-section__head--compact {
    margin-bottom: 12px;
  }

  .gp-section__head--with-action {
    align-items: center;
    margin-bottom: 0;
  }

  .gp-section__head h2 {
    margin: 0;
    font-size: 24px;
    font-weight: 900;
    color: #f4e5a6;
  }

  .gp-section__head p {
    margin: 4px 0 0;
    color: rgba(212,175,55,0.72);
    font-size: 13px;
  }

  .gp-executive-chip {
    max-width: 420px;
    border-radius: 18px;
    border: 1px solid rgba(54,179,126,0.22);
    background: rgba(54,179,126,0.055);
    padding: 14px 16px;
  }

  .gp-executive-chip span {
    display: block;
    color: rgba(54,179,126,0.88);
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .gp-executive-chip b {
    display: block;
    margin-top: 8px;
    color: rgba(255,255,255,0.96);
    font-size: 14px;
    line-height: 1.35;
  }

  .gp-executive-chip small {
    display: block;
    margin-top: 6px;
    color: rgba(244,229,166,0.72);
    font-size: 11px;
    line-height: 1.45;
  }

  .gp-kpi-grid,
  .gp-funnel-grid,
  .gp-category-grid,
  .gp-alert-grid,
  .gp-module-grid,
  .gp-two-col {
    display: grid;
    gap: 14px;
  }

  .gp-kpi-grid--eight,
  .gp-kpi-grid--modules {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .gp-funnel-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .gp-category-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .gp-alert-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .gp-module-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .gp-two-col {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .gp-kpi-card,
  .gp-funnel-step,
  .gp-category-card,
  .gp-alert-column,
  .gp-mini-card,
  .gp-module-card {
    border-radius: 20px;
    background: rgba(255,255,255,0.02);
    border: 1px solid rgba(212,175,55,0.20);
  }

  .gp-kpi-card {
    padding: 18px;
    min-height: 138px;
  }

  .gp-kpi-card--danger {
    border-color: rgba(255,92,92,0.28);
    background: rgba(255,92,92,0.055);
  }

  .gp-kpi-card--warn {
    border-color: rgba(255,185,92,0.28);
    background: rgba(255,185,92,0.055);
  }

  .gp-kpi-card--info {
    border-color: rgba(95,160,255,0.24);
    background: rgba(95,160,255,0.055);
  }

  .gp-kpi-card__label {
    color: rgba(212,175,55,0.70);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.2px;
  }

  .gp-kpi-card__value {
    margin-top: 10px;
    color: rgba(255,255,255,0.96);
    font-size: 34px;
    line-height: 1;
    font-weight: 900;
  }

  .gp-kpi-card__meta {
    margin-top: 14px;
    color: rgba(255,255,255,0.60);
    font-size: 12px;
    line-height: 1.5;
  }

  .gp-funnel-step {
    padding: 18px;
    min-height: 118px;
    position: relative;
    overflow: hidden;
  }

  .gp-funnel-step::after {
    content: "";
    position: absolute;
    inset: auto 16px 12px 16px;
    height: 4px;
    border-radius: 999px;
    background: rgba(212,175,55,0.26);
  }

  .gp-funnel-step--danger::after {
    background: rgba(255,92,92,0.42);
  }

  .gp-funnel-step--warn::after {
    background: rgba(255,185,92,0.42);
  }

  .gp-funnel-step--info::after {
    background: rgba(95,160,255,0.42);
  }

  .gp-funnel-step__label {
    color: rgba(255,255,255,0.64);
    font-size: 12px;
    font-weight: 800;
  }

  .gp-funnel-step__value {
    margin-top: 10px;
    font-size: 32px;
    line-height: 1;
    font-weight: 900;
    color: #f4e5a6;
  }

  .gp-funnel-step__percent {
    margin-top: 10px;
    color: rgba(255,255,255,0.56);
    font-size: 12px;
  }

  .gp-category-card {
    min-height: 78px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
  }

  .gp-category-card span {
    color: rgba(255,255,255,0.62);
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.4px;
  }

  .gp-category-card b {
    color: rgba(255,255,255,0.95);
    font-size: 18px;
  }

  .gp-category-card small {
    color: rgba(212,175,55,0.62);
    font-size: 11px;
    line-height: 1.4;
  }

  .gp-alert-column {
    padding: 16px;
  }

  .gp-alert-column__title {
    color: #f4e5a6;
    font-size: 13px;
    font-weight: 900;
    letter-spacing: 0.4px;
    margin-bottom: 12px;
  }

  .gp-card-list {
    display: grid;
    gap: 10px;
  }

  .gp-mini-card,
  .gp-module-card {
    padding: 14px;
  }

  .gp-mini-card__top,
  .gp-module-card__top {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: center;
  }

  .gp-mini-card__top strong,
  .gp-module-card__top strong {
    color: rgba(255,255,255,0.92);
    font-size: 13px;
  }

  .gp-mini-card__top span,
  .gp-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 28px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid rgba(212,175,55,0.24);
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.2px;
    white-space: nowrap;
  }

  .gp-mini-card p {
    margin: 10px 0 0;
    color: rgba(255,255,255,0.68);
    font-size: 12px;
    line-height: 1.5;
  }

  .gp-mini-card small,
  .gp-mini-card__meta small,
  .gp-module-card small {
    color: rgba(212,175,55,0.62);
    font-size: 11px;
  }

  .gp-mini-card__meta {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    margin-top: 10px;
  }

  .gp-module-card__value {
    margin: 16px 0 8px;
    color: #f4e5a6;
    font-size: 30px;
    font-weight: 900;
    line-height: 1;
  }

  .gp-empty {
    border-radius: 16px;
    border: 1px dashed rgba(212,175,55,0.22);
    padding: 18px;
    color: rgba(255,255,255,0.62);
    font-size: 13px;
  }

  .gp-empty--small {
    padding: 14px;
    font-size: 12px;
  }

  @media (max-width: 1280px) {
    .gp-kpi-grid--eight,
    .gp-kpi-grid--modules,
    .gp-category-grid,
    .gp-module-grid,
    .gp-contract-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .gp-alert-grid,
    .gp-two-col {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 980px) {
    .gp-hero {
      flex-direction: column;
    }

    .gp-hero__status-grid {
      width: 100%;
    }

    .gp-funnel-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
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

    .gp-kpi-grid--eight,
    .gp-kpi-grid--modules,
    .gp-category-grid,
    .gp-module-grid,
    .gp-contract-grid,
    .gp-hero__status-grid,
    .gp-funnel-grid {
      grid-template-columns: 1fr;
    }

    .gp-hero__title {
      font-size: 34px;
    }
  }
`;
