import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type NullableNumber = number | string | null | undefined;

type LogRow = {
  occurred_at?: string | null;
  occurred_at_sp?: string | null;
  event_type?: string | null;
  category?: string | null;
  categoria?: string | null;
  severity?: string | null;
  criticidade?: string | null;
  result?: string | null;
  resultado?: string | null;
  action?: string | null;
  acao?: string | null;
  entity_table?: string | null;
  module?: string | null;
  modulo?: string | null;
  message?: string | null;
  descricao?: string | null;
  details?: Record<string, unknown> | null;
};

type SeverityFilter = "ALL" | "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
type ResultFilter = "ALL" | "SUCCESS" | "FAIL" | "DENIED" | "WARNING";
type ActionFilter =
  | "ALL"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "READ"
  | "DOWNLOAD"
  | "UPLOAD"
  | "LOGIN"
  | "RESET"
  | "PUBLISH"
  | "ARCHIVE"
  | "REGISTER"
  | "HEALTH";
type PeriodFilter = "ALL" | "TODAY" | "7D" | "30D";

type ModuleKey =
  | "ALL"
  | "AGENDA"
  | "COMUNICADOS"
  | "METAS"
  | "MATERIAIS"
  | "TERRITORIOS"
  | "ELEITORES"
  | "AUTH"
  | "STORAGE"
  | "SYSTEM"
  | "DATABASE";

type ModuleOption = {
  key: ModuleKey;
  label: string;
  description: string;
  aliases: string[];
};

const SOURCE_NORMALIZED = "v_logs_normalizados";
const FETCH_LIMIT = 500;
const DETAIL_LIMIT = 8;

const MODULES: ModuleOption[] = [
  { key: "ALL", label: "Todos os módulos", description: "Leitura consolidada de toda a estrutura.", aliases: [] },
  { key: "AGENDA", label: "Agenda", description: "Agenda pública/restrita, missões, ações institucionais, materiais vinculados, acessos e falhas.", aliases: ["AGENDA", "gp_agenda", "MISSAO", "MISSÃO", "MISSOES", "MISSÕES", "MISSION", "MISSIONS", "ACAO_PUBLICA", "AÇÃO_PUBLICA", "PUBLIC_MISSION", "AGENDA_MISSION"] },
  { key: "COMUNICADOS", label: "Comunicados", description: "Publicações, leitura, gestão e bloqueios de comunicados.", aliases: ["COMUNICADOS", "COMUNICADO", "gp_comunicados"] },
  { key: "METAS", label: "Metas", description: "Objetivos operacionais, alterações, travas e inconsistências.", aliases: ["METAS", "META", "gp_metas"] },
  { key: "MATERIAIS", label: "Materiais", description: "Uploads, downloads, anexos e uso dos materiais públicos/restritos.", aliases: ["MATERIAIS", "MATERIAL", "gp_materials", "gp_agenda_assets"] },
  { key: "TERRITORIOS", label: "Territórios", description: "Bairros, condomínios, áreas rurais e estrutura territorial.", aliases: ["TERRITORIOS", "TERRITÓRIOS", "gp_bairros", "gp_condominios", "gp_area_rural", "gp_areas_rurais", "gp_cidades"] },
  { key: "ELEITORES", label: "Eleitores", description: "Cadastros e alterações de eleitores no campo.", aliases: ["ELEITORES", "ELEITOR", "gp_eleitores"] },
  { key: "AUTH", label: "Autenticação", description: "Login, acesso negado, sessão e tentativas suspeitas.", aliases: ["AUTH", "AUTENTICACAO", "AUTENTICAÇÃO", "auth"] },
  { key: "STORAGE", label: "Arquivos", description: "Uploads, downloads, falhas de arquivos e armazenamento.", aliases: ["STORAGE", "ARQUIVOS", "storage"] },
  { key: "SYSTEM", label: "Sistema", description: "Saúde técnica, rotinas internas e eventos estruturais.", aliases: ["SYSTEM", "SISTEMA", "RPC", "system"] },
  { key: "DATABASE", label: "Banco de dados", description: "Falhas, inconsistências e eventos ligados ao banco.", aliases: ["DATABASE", "BANCO", "database"] },
];

function toNumber(value: NullableNumber): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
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

function normalizeText(value?: string | null) {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

function safeText(value?: string | null) {
  return (value || "").toString().toLowerCase();
}

function getDetailsText(row: LogRow, key: string) {
  const value = row.details?.[key];
  return typeof value === "string" ? value : null;
}

function normalizeSeverity(value?: string | null): SeverityFilter {
  const v = normalizeText(value);

  if (v.includes("CRITICAL") || v.includes("CRITICO")) return "CRITICAL";
  if (v.includes("HIGH") || v.includes("ALTO") || v.includes("ALTA")) return "HIGH";
  if (v.includes("MEDIUM") || v.includes("MEDIO") || v.includes("MEDIA")) return "MEDIUM";
  if (v.includes("LOW") || v.includes("BAIXO") || v.includes("BAIXA")) return "LOW";

  return "INFO";
}

function severityLabel(value?: string | null) {
  const severity = normalizeSeverity(value);

  if (severity === "CRITICAL") return "Crítico";
  if (severity === "HIGH") return "Alta prioridade";
  if (severity === "MEDIUM") return "Prioridade média";
  if (severity === "LOW") return "Baixa prioridade";
  return "Informativo";
}

function severityStyle(value?: string | null) {
  const severity = normalizeSeverity(value);

  if (severity === "CRITICAL") {
    return { border: "rgba(255,92,92,0.42)", bg: "rgba(255,92,92,0.12)", color: "#FFB0B0" };
  }

  if (severity === "HIGH") {
    return { border: "rgba(255,185,92,0.42)", bg: "rgba(255,185,92,0.12)", color: "#FFD59B" };
  }

  if (severity === "MEDIUM") {
    return { border: "rgba(95,160,255,0.34)", bg: "rgba(95,160,255,0.10)", color: "#A9C8FF" };
  }

  if (severity === "LOW") {
    return { border: "rgba(54,179,126,0.28)", bg: "rgba(54,179,126,0.08)", color: "#A7F3C7" };
  }

  return { border: "rgba(54,179,126,0.28)", bg: "rgba(54,179,126,0.08)", color: "#A7F3C7" };
}

function inferResult(row: LogRow): ResultFilter {
  const direct = normalizeText(row.result || row.resultado || getDetailsText(row, "result"));
  const eventType = normalizeText(row.event_type);

  const source = direct || eventType;

  if (source.includes("DENIED") || source.includes("NEGADO")) return "DENIED";
  if (source.includes("WARNING") || source.includes("ALERTA")) return "WARNING";
  if (source.includes("FAIL") || source.includes("ERROR") || source.includes("ERRO") || source.includes("FALHA")) return "FAIL";
  if (source.includes("SUCCESS") || source.includes("OK") || source.includes("SUCESSO")) return "SUCCESS";

  return "SUCCESS";
}

function resultLabel(value: ResultFilter) {
  const dictionary: Record<ResultFilter, string> = {
    ALL: "Todos",
    SUCCESS: "Operacional",
    FAIL: "Falha",
    DENIED: "Bloqueado",
    WARNING: "Em alerta",
  };

  return dictionary[value];
}

function inferAction(row: LogRow): ActionFilter {
  const direct = normalizeText(row.action || row.acao || getDetailsText(row, "action"));
  const eventType = normalizeText(row.event_type);

  const source = direct || eventType;

  const actions: ActionFilter[] = [
    "CREATE",
    "UPDATE",
    "DELETE",
    "READ",
    "DOWNLOAD",
    "UPLOAD",
    "LOGIN",
    "RESET",
    "PUBLISH",
    "ARCHIVE",
    "REGISTER",
    "HEALTH",
  ];

  return actions.find((action) => source.includes(action)) || "READ";
}

function actionLabel(value: ActionFilter) {
  const dictionary: Record<ActionFilter, string> = {
    ALL: "Todas",
    CREATE: "Criar",
    UPDATE: "Atualizar",
    DELETE: "Excluir",
    READ: "Ler",
    DOWNLOAD: "Download",
    UPLOAD: "Upload",
    LOGIN: "Entrada",
    RESET: "Redefinir",
    PUBLISH: "Publicar",
    ARCHIVE: "Arquivar",
    REGISTER: "Cadastrar",
    HEALTH: "Verificação estrutural",
  };

  return dictionary[value];
}

function translateEventType(value?: string | null) {
  const v = normalizeText(value);

  const dictionary: Record<string, string> = {
    ELEITOR_CREATE: "Cadastro de eleitor",
    ELEITOR_CREATE_SUCCESS: "Cadastro de eleitor realizado",
    ELEITOR_UPDATE_SUCCESS: "Eleitor atualizado",
    AUTH_LOGIN_SUCCESS: "Login realizado",
    AUTH_LOGIN_FAIL: "Falha de login",
    AUTH_ACCESS_DENIED: "Acesso negado",
    STORAGE_UPLOAD_SUCCESS: "Upload realizado",
    STORAGE_UPLOAD_FAIL: "Falha em upload",
    AGENDA_CREATE_SUCCESS: "Agenda criada",
    AGENDA_UPDATE_SUCCESS: "Agenda atualizada",
    AGENDA_DELETE_SUCCESS: "Agenda excluída",
    AGENDA_ACCESS_DENIED: "Acesso negado à Agenda",
    AGENDA_MISSION_CREATE: "Missão criada na Agenda",
    AGENDA_MISSION_CREATE_SUCCESS: "Missão criada na Agenda",
    AGENDA_MISSION_UPDATE: "Missão atualizada na Agenda",
    AGENDA_MISSION_UPDATE_SUCCESS: "Missão atualizada na Agenda",
    AGENDA_MISSION_DELETE: "Missão removida da Agenda",
    AGENDA_MISSION_DELETE_SUCCESS: "Missão removida da Agenda",
    AGENDA_MISSION_ACCESS_DENIED: "Acesso negado à missão da Agenda",
    PUBLIC_MISSION_VIEW: "Missão pública visualizada",
    PUBLIC_MISSION_COMPLETE: "Missão pública concluída",
    PUBLIC_MISSION_SCORE_GRANTED: "Pontuação de missão pública registrada",
    PUBLIC_MISSION_LEVEL_UP: "Progressão pública por missão registrada",
    MISSION_VIEW: "Missão visualizada",
    MISSION_COMPLETE: "Missão concluída",
    MISSION_SCORE_GRANTED: "Pontuação de missão registrada",
    COMUNICADO_CREATE_SUCCESS: "Comunicado criado",
    COMUNICADO_PUBLISH_SUCCESS: "Comunicado publicado",
    META_CREATE_SUCCESS: "Meta criada",
    META_UPDATE_SUCCESS: "Meta atualizada",
    SYSTEM_HEALTH_SUCCESS: "Saúde do sistema validada",
  };

  if (dictionary[v]) return dictionary[v];

  if (v.includes("MISSION") || v.includes("MISSAO")) {
    if (v.includes("ACCESS_DENIED") || v.includes("DENIED")) return "Acesso negado à missão da Agenda";
    if (v.includes("COMPLETE")) return "Missão da Agenda concluída";
    if (v.includes("SCORE")) return "Pontuação de missão registrada";
    if (v.includes("CREATE")) return "Missão criada na Agenda";
    if (v.includes("UPDATE")) return "Missão atualizada na Agenda";
    return "Missão vinculada à Agenda";
  }

  if (v.includes("AGENDA")) return "Ocorrência vinculada à Agenda";

  return value || "-";
}

function translateCategory(value?: string | null) {
  const v = normalizeText(value);

  const dictionary: Record<string, string> = {
    AUTH: "Autenticação",
    SECURITY: "Segurança",
    RPC: "Rotinas internas",
    STORAGE: "Arquivos",
    SYSTEM: "Sistema",
    DATABASE: "Banco de dados",
    AGENDA: "Agenda",
    COMUNICADOS: "Comunicados",
    MISSIONS: "Missões da Agenda",
    MISSION: "Missões da Agenda",
    MISSOES: "Missões da Agenda",
    MISSAO: "Missões da Agenda",
    METAS: "Metas",
    PUBLIC: "Público",
    INTERNAL: "Interno",
    ELEITORES: "Eleitores",
    MATERIAIS: "Materiais",
    TERRITORIOS: "Territórios",
  };

  return dictionary[v] || value || "-";
}

function translateModule(value?: string | null) {
  const normalized = normalizeText(value).toLowerCase();

  const dictionary: Record<string, string> = {
    gp_eleitores: "Eleitores",
    eleitores: "Eleitores",
    eleitor: "Eleitores",
    gp_agenda: "Agenda",
    agenda: "Agenda",
    gp_missions: "Agenda",
    missions: "Agenda",
    mission: "Agenda",
    missoes: "Agenda",
    missao: "Agenda",
    gp_agenda_assets: "Materiais",
    gp_materials: "Materiais",
    materiais: "Materiais",
    material: "Materiais",
    gp_comunicados: "Comunicados",
    comunicados: "Comunicados",
    comunicado: "Comunicados",
    gp_metas: "Metas",
    metas: "Metas",
    meta: "Metas",
    gp_bairros: "Territórios",
    gp_condominios: "Territórios",
    gp_area_rural: "Territórios",
    gp_areas_rurais: "Territórios",
    territorios: "Territórios",
    auth: "Autenticação",
    storage: "Arquivos",
    system: "Sistema",
    database: "Banco de dados",
    rpc: "Sistema",
    role_assignments: "Indicações e permissões",
    users_profile: "Perfis internos",
  };

  return dictionary[normalized] || value || "-";
}

function getRawModule(row: LogRow) {
  return (
    row.module ||
    row.modulo ||
    getDetailsText(row, "module") ||
    row.entity_table ||
    row.category ||
    row.categoria ||
    "-"
  );
}

function getModuleKey(row: LogRow): ModuleKey {
  const moduleText = normalizeText(getRawModule(row));
  const eventText = normalizeText(row.event_type);
  const entityText = normalizeText(row.entity_table);
  const categoryText = normalizeText(row.category || row.categoria);
  const haystack = `${moduleText} ${eventText} ${entityText} ${categoryText}`;

  const found = MODULES.find((module) => {
    if (module.key === "ALL") return false;
    return module.aliases.some((alias) => haystack.includes(normalizeText(alias)));
  });

  return found?.key || "SYSTEM";
}

function isStructuralModule(moduleKey: ModuleKey) {
  return ["AUTH", "STORAGE", "SYSTEM", "DATABASE"].includes(moduleKey);
}

function getMessage(row: LogRow) {
  if (row.message || row.descricao) {
    return row.message || row.descricao || "";
  }

  const moduleKey = getModuleKey(row);

  if (moduleKey === "ELEITORES") {
    return "Registro operacional auditável de atividade em campo vinculado ao módulo de eleitores.";
  }

  if (moduleKey === "AGENDA") {
    return "Registro operacional auditável vinculado à Agenda, incluindo missões públicas ou restritas.";
  }

  if (moduleKey === "METAS") {
    return "Registro auditável vinculado à execução ou gestão de metas operacionais.";
  }

  if (moduleKey === "MATERIAIS") {
    return "Registro auditável vinculado ao consumo, upload ou gestão de materiais.";
  }

  if (moduleKey === "TERRITORIOS") {
    return "Registro operacional auditável vinculado à estrutura territorial.";
  }

  if (moduleKey === "COMUNICADOS") {
    return "Registro auditável vinculado à comunicação institucional.";
  }

  if (isStructuralModule(moduleKey)) {
    return "Ocorrência institucional registrada pelo motor de auditoria.";
  }

  return "Registro auditável identificado pelo motor institucional.";
}

function getLogDate(row: LogRow) {
  return row.occurred_at || row.occurred_at_sp || null;
}

function periodStart(period: PeriodFilter) {
  if (period === "ALL") return null;

  const now = new Date();

  if (period === "TODAY") {
    now.setHours(0, 0, 0, 0);
    return now;
  }

  if (period === "7D") {
    now.setDate(now.getDate() - 7);
    return now;
  }

  now.setDate(now.getDate() - 30);
  return now;
}

function moduleDescription(moduleKey: ModuleKey) {
  return MODULES.find((module) => module.key === moduleKey)?.description || "Leitura modular.";
}

function moduleLabel(moduleKey: ModuleKey) {
  return MODULES.find((module) => module.key === moduleKey)?.label || "Módulo";
}

function healthFromStats(stats: {
  total: number;
  critical: number;
  high: number;
  fail: number;
  denied: number;
  warning: number;
}) {
  if (stats.critical > 0 || stats.fail >= 5 || stats.denied >= 5) return "Crítico";
  if (stats.high > 0 || stats.fail > 0 || stats.denied > 0 || stats.warning > 0) return "Atenção";
  if (stats.total === 0) return "Sem leitura";
  return "Operacional";
}

function recommendationFromStats(moduleKey: ModuleKey, stats: { total: number; critical: number; high: number; fail: number; denied: number; warning: number }) {
  if (stats.total === 0) {
    if (moduleKey === "AGENDA") {
      return "Nenhuma ocorrência encontrada para Agenda no recorte atual. Missões públicas/restritas também entram nesta leitura quando registradas como ações da Agenda.";
    }

    return `Nenhuma ocorrência encontrada para ${moduleLabel(moduleKey)} no recorte atual. O módulo não apresenta atividade institucional registrada dentro do filtro selecionado.`;
  }

  if (stats.critical > 0) {
    return "Prioridade máxima: investigar as ocorrências críticas antes de avançar novas alterações neste módulo.";
  }

  if (stats.denied > 0) {
    return "Revisar permissões, rotas protegidas e fluxo de acesso. Há bloqueios registrados no recorte atual.";
  }

  if (stats.fail > 0) {
    return "Investigar falhas recorrentes e validar a integração operacional entre a tela, o banco e as regras de acesso.";
  }

  if (stats.warning > 0 || stats.high > 0) {
    return "Monitorar alertas e validar se as ocorrências estão sendo registradas de forma consistente pelo módulo.";
  }

  return "Sem ação corretiva imediata. Módulo com leitura institucional estável dentro do recorte atual.";
}

export default function LogsConsulta() {
  const navigate = useNavigate();

  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [moduleFilter, setModuleFilter] = useState<ModuleKey>("ALL");
  const [resultFilter, setResultFilter] = useState<ResultFilter>("ALL");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");
  const [actionFilter, setActionFilter] = useState<ActionFilter>("ALL");
  const [period, setPeriod] = useState<PeriodFilter>("30D");
  const [search, setSearch] = useState("");

  async function load() {
    setLoading(true);
    setError(null);

    let query = supabase
      .schema("gp")
      .from(SOURCE_NORMALIZED)
      .select("*")
      .order("occurred_at", { ascending: false })
      .limit(FETCH_LIMIT);

    const start = periodStart(period);
    if (start) {
      query = query.gte("occurred_at", start.toISOString());
    }

    const { data, error } = await query;

    if (error) {
      setRows([]);
      setError(error.message);
      setUpdatedAt(new Date().toISOString());
      setLoading(false);
      return;
    }

    setRows((data as LogRow[]) || []);
    setUpdatedAt(new Date().toISOString());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [period]);

  const filteredRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return rows.filter((row) => {
      const rowModule = getModuleKey(row);
      const rowSeverity = normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity"));
      const rowResult = inferResult(row);
      const rowAction = inferAction(row);

      if (moduleFilter !== "ALL" && rowModule !== moduleFilter) return false;
      if (severityFilter !== "ALL" && rowSeverity !== severityFilter) return false;
      if (resultFilter !== "ALL" && rowResult !== resultFilter) return false;
      if (actionFilter !== "ALL" && rowAction !== actionFilter) return false;

      if (!normalizedSearch) return true;

      const haystack = [
        translateEventType(row.event_type),
        translateCategory(row.category || row.categoria),
        translateModule(getRawModule(row)),
        getMessage(row),
        row.event_type,
        row.category,
        row.categoria,
        getRawModule(row),
        row.entity_table,
      ]
        .map((item) => safeText(item))
        .join(" ");

      return haystack.includes(normalizedSearch);
    });
  }, [rows, search, severityFilter, resultFilter, actionFilter, moduleFilter]);

  const stats = useMemo(() => {
    const total = filteredRows.length;
    const critical = filteredRows.filter((row) => normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity")) === "CRITICAL").length;
    const high = filteredRows.filter((row) => normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity")) === "HIGH").length;
    const medium = filteredRows.filter((row) => normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity")) === "MEDIUM").length;
    const low = filteredRows.filter((row) => normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity")) === "LOW").length;
    const info = filteredRows.filter((row) => normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity")) === "INFO").length;
    const success = filteredRows.filter((row) => inferResult(row) === "SUCCESS").length;
    const fail = filteredRows.filter((row) => inferResult(row) === "FAIL").length;
    const denied = filteredRows.filter((row) => inferResult(row) === "DENIED").length;
    const warning = filteredRows.filter((row) => inferResult(row) === "WARNING").length;
    const last = filteredRows[0];

    return { total, critical, high, medium, low, info, success, fail, denied, warning, last };
  }, [filteredRows]);

  const eventFrequency = useMemo(() => {
    const map = new Map<string, number>();

    filteredRows.forEach((row) => {
      const key = row.event_type || "EVENTO_SEM_TIPO";
      map.set(key, (map.get(key) || 0) + 1);
    });

    return Array.from(map.entries())
      .map(([eventType, total]) => ({ eventType, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [filteredRows]);

  const moduleBreakdown = useMemo(() => {
    const map = new Map<ModuleKey, number>();

    filteredRows.forEach((row) => {
      const key = getModuleKey(row);
      map.set(key, (map.get(key) || 0) + 1);
    });

    return Array.from(map.entries())
      .map(([moduleKey, total]) => ({ moduleKey, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [filteredRows]);

  const relevantRows = useMemo(() => {
    const priorityScore = (row: LogRow) => {
      const severity = normalizeSeverity(row.severity || row.criticidade || getDetailsText(row, "severity"));
      const result = inferResult(row);

      if (severity === "CRITICAL") return 100;
      if (result === "DENIED") return 90;
      if (result === "FAIL") return 80;
      if (severity === "HIGH") return 70;
      if (result === "WARNING") return 60;
      if (severity === "MEDIUM") return 50;
      return 10;
    };

    return [...filteredRows]
      .sort((a, b) => {
        const scoreDiff = priorityScore(b) - priorityScore(a);
        if (scoreDiff !== 0) return scoreDiff;

        const dateA = new Date(getLogDate(a) || 0).getTime();
        const dateB = new Date(getLogDate(b) || 0).getTime();
        return dateB - dateA;
      })
      .slice(0, DETAIL_LIMIT);
  }, [filteredRows]);

  const health = healthFromStats(stats);
  const recommendation = recommendationFromStats(moduleFilter, stats);

  return (
    <div className="gp-logs-page">
      <div className="gp-logs-shell">
        <header className="gp-logs-hero">
          <div>
            <div className="gp-logs-eyebrow">INVESTIGAÇÃO INSTITUCIONAL / AUDITORIA MODULAR</div>
            <h1>Central de Investigação Institucional</h1>
            <p>
              Selecione um módulo e analise saúde estrutural, falhas, bloqueios de acesso, criticidade, recorrência e ocorrências relevantes. Na Agenda, as missões entram como ações institucionais públicas ou restritas.
            </p>

            <div className="gp-logs-actions">
              <button className="gp-btn gp-btn--ghost" onClick={() => navigate("/logs")}>
                Voltar ao painel
              </button>
              <button className="gp-btn gp-btn--solid" onClick={load} disabled={loading}>
                Atualizar leitura
              </button>
            </div>

            <div className="gp-logs-meta">
              <span>
                Fonte: <b>Motor institucional de auditoria ativo</b>
              </span>
              <span>
                Carregados: <b>{fmtNumber(rows.length)}</b>
              </span>
              <span>
                Analisados: <b>{fmtNumber(filteredRows.length)}</b>
              </span>
              <span>
                Atualizado: <b>{fmtDT(updatedAt)}</b>
              </span>
            </div>
          </div>

          <div className={`gp-health-card gp-health-card--${health === "Crítico" ? "danger" : health === "Atenção" ? "warn" : "ok"}`}>
            <span>Status da análise</span>
            <strong>{error ? "Atenção" : health}</strong>
            <small>{error ? "Falha ao ler a fonte institucional" : moduleLabel(moduleFilter)}</small>
          </div>
        </header>

        {error && (
          <section className="gp-error-panel">
            <strong>Falha na consulta de logs.</strong>
            <span>{error}</span>
          </section>
        )}

        <section className="gp-panel gp-panel--focus">
          <div className="gp-section-head">
            <div>
              <h2>Filtros de investigação</h2>
              <p>Módulo é o eixo principal. No recorte da Agenda, missões públicas e restritas são tratadas como ações institucionais vinculadas à Agenda.</p>
            </div>
          </div>

          <div className="gp-filter-grid">
            <label className="gp-field gp-field--module">
              <span>Módulo para análise</span>
              <select value={moduleFilter} onChange={(event) => setModuleFilter(event.target.value as ModuleKey)}>
                {MODULES.map((module) => (
                  <option key={module.key} value={module.key}>
                    {module.label}
                  </option>
                ))}
              </select>
              <small>{moduleDescription(moduleFilter)}</small>
            </label>

            <label className="gp-field">
              <span>Resultado</span>
              <select value={resultFilter} onChange={(event) => setResultFilter(event.target.value as ResultFilter)}>
                <option value="ALL">Todos</option>
                <option value="SUCCESS">Operacional</option>
                <option value="FAIL">Falha</option>
                <option value="DENIED">Bloqueado</option>
                <option value="WARNING">Em alerta</option>
              </select>
            </label>

            <label className="gp-field">
              <span>Severidade</span>
              <select value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value as SeverityFilter)}>
                <option value="ALL">Todas</option>
                <option value="CRITICAL">Crítico</option>
                <option value="HIGH">Alta prioridade</option>
                <option value="MEDIUM">Prioridade média</option>
                <option value="LOW">Baixa prioridade</option>
                <option value="INFO">Informativo</option>
              </select>
            </label>

            <label className="gp-field">
              <span>Ação</span>
              <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value as ActionFilter)}>
                <option value="ALL">Todas</option>
                <option value="CREATE">Criar</option>
                <option value="UPDATE">Atualizar</option>
                <option value="DELETE">Excluir</option>
                <option value="READ">Ler</option>
                <option value="DOWNLOAD">Download</option>
                <option value="UPLOAD">Upload</option>
                <option value="LOGIN">Entrada</option>
                <option value="RESET">Redefinir</option>
                <option value="PUBLISH">Publicar</option>
                <option value="ARCHIVE">Arquivar</option>
                <option value="REGISTER">Cadastrar</option>
                <option value="HEALTH">Verificação estrutural</option>
              </select>
            </label>

            <label className="gp-field">
              <span>Período</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value as PeriodFilter)}>
                <option value="TODAY">Hoje</option>
                <option value="7D">Últimos 7 dias</option>
                <option value="30D">Últimos 30 dias</option>
                <option value="ALL">Todo histórico carregável</option>
              </select>
            </label>

            <label className="gp-field gp-field--search">
              <span>Busca complementar</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por descrição, módulo ou ocorrência..."
              />
            </label>
          </div>
        </section>

        <section className="gp-panel">
          <div className="gp-section-head">
            <div>
              <h2>Inteligência do módulo</h2>
              <p>Leitura executiva do recorte selecionado, sem exposição técnica desnecessária.</p>
            </div>
          </div>

          <div className="gp-intel-grid">
            <InsightCard label="Status estrutural" value={health} meta={moduleLabel(moduleFilter)} tone={health === "Crítico" ? "danger" : health === "Atenção" ? "warn" : "ok"} />
            <InsightCard label="Eventos analisados" value={stats.total} meta="Dentro do filtro atual" />
            <InsightCard label="Falhas detectadas" value={stats.fail} meta="Ocorrências com falha no recorte atual" tone={stats.fail > 0 ? "warn" : "ok"} />
            <InsightCard label="Bloqueios de acesso" value={stats.denied} meta="Tentativas impedidas pelas regras de acesso" tone={stats.denied > 0 ? "warn" : "ok"} />
            <InsightCard label="Ocorrências críticas" value={stats.critical} meta="Exigem atenção superior imediata" tone={stats.critical > 0 ? "danger" : "ok"} />
            <InsightCard label="Última ocorrência" value={fmtDT(getLogDate(stats.last || {}))} meta={translateEventType(stats.last?.event_type)} />
          </div>

          <div className="gp-recommendation">
            <span>Recomendação executiva</span>
            <strong>{recommendation}</strong>
          </div>
        </section>

        <section className="gp-panel">
          <div className="gp-section-head">
            <div>
              <h2>Distribuição da investigação</h2>
              <p>Resumo por resultado e criticidade para tomada de decisão rápida.</p>
            </div>
          </div>

          <div className="gp-summary-grid">
            <SummaryCard label="Operacional" value={stats.success} total={stats.total} tone="ok" />
            <SummaryCard label="Falha" value={stats.fail} total={stats.total} tone="warn" />
            <SummaryCard label="Bloqueado" value={stats.denied} total={stats.total} tone="danger" />
            <SummaryCard label="Em alerta" value={stats.warning} total={stats.total} tone="medium" />
            <SummaryCard label="Alta ou crítica" value={stats.high + stats.critical} total={stats.total} tone="danger" />
            <SummaryCard label="Informativo" value={stats.info + stats.low} total={stats.total} tone="ok" />
          </div>
        </section>

        <section className="gp-panel">
          <div className="gp-section-head">
            <div>
              <h2>Ocorrências e módulos recorrentes</h2>
              <p>O objetivo é apontar concentração e padrão, sem transformar a tela em listagem bruta.</p>
            </div>
          </div>

          <div className="gp-two-columns">
            <div className="gp-list-panel">
              <h3>Ocorrências mais frequentes</h3>
              {eventFrequency.length === 0 ? (
                <div className="gp-empty">Nenhuma ocorrência encontrada no recorte atual.</div>
              ) : (
                eventFrequency.map((item) => (
                  <div className="gp-rank-card" key={item.eventType}>
                    <div>
                      <strong>{translateEventType(item.eventType)}</strong>
                      <span>Ocorrências semelhantes agrupadas</span>
                    </div>
                    <b>{fmtNumber(item.total)}</b>
                  </div>
                ))
              )}
            </div>

            <div className="gp-list-panel">
              <h3>Concentração por módulo</h3>
              {moduleBreakdown.length === 0 ? (
                <div className="gp-empty">Nenhum módulo encontrado no recorte atual.</div>
              ) : (
                moduleBreakdown.map((item) => (
                  <div className="gp-rank-card" key={item.moduleKey}>
                    <div>
                      <strong>{moduleLabel(item.moduleKey)}</strong>
                      <span>{moduleDescription(item.moduleKey)}</span>
                    </div>
                    <b>{fmtNumber(item.total)}</b>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="gp-panel">
          <div className="gp-section-head">
            <div>
              <h2>Ocorrências relevantes para investigação</h2>
              <p>
                Mostra apenas as ocorrências prioritárias do recorte. Não é listagem geral; é investigação controlada.
              </p>
            </div>
            <div className="gp-pagination-info">
              Exibindo <b>{Math.min(relevantRows.length, DETAIL_LIMIT)}</b> de <b>{fmtNumber(filteredRows.length)}</b>
            </div>
          </div>

          {loading ? (
            <div className="gp-empty">Carregando leitura institucional...</div>
          ) : relevantRows.length === 0 ? (
            <div className="gp-empty">Nenhuma ocorrência encontrada para os filtros aplicados.</div>
          ) : (
            <div className="gp-record-grid">
              {relevantRows.map((row, index) => {
                const style = severityStyle(row.severity || row.criticidade || getDetailsText(row, "severity"));
                const result = inferResult(row);
                const action = inferAction(row);
                const moduleKey = getModuleKey(row);

                return (
                  <article className="gp-record-card" key={`${getLogDate(row) || "log"}-${index}`}>
                    <div className="gp-record-card__top">
                      <div>
                        <strong>{translateEventType(row.event_type)}</strong>
                        <span>{fmtDT(row.occurred_at_sp || row.occurred_at)}</span>
                      </div>
                      <span className="gp-pill" style={{ borderColor: style.border, background: style.bg, color: style.color }}>
                        {severityLabel(row.severity || row.criticidade || getDetailsText(row, "severity"))}
                      </span>
                    </div>

                    <div className="gp-record-card__meta">
                      <span>Módulo: <b>{moduleLabel(moduleKey)}</b></span>
                      <span>Resultado: <b>{resultLabel(result)}</b></span>
                      <span>Ação: <b>{actionLabel(action)}</b></span>
                    </div>

                    <p>{getMessage(row)}</p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <style>{styles}</style>
    </div>
  );
}

function InsightCard({
  label,
  value,
  meta,
  tone,
}: {
  label: string;
  value: NullableNumber | string;
  meta: string;
  tone?: "danger" | "warn" | "medium" | "ok";
}) {
  return (
    <div className={`gp-insight-card ${tone ? `gp-insight-card--${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{typeof value === "number" ? fmtNumber(value) : value}</strong>
      <small>{meta}</small>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  tone: "danger" | "warn" | "medium" | "ok";
}) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className={`gp-summary-card gp-summary-card--${tone}`}>
      <div className="gp-summary-card__top">
        <span>{label}</span>
        <b>{percent}%</b>
      </div>
      <strong>{fmtNumber(value)}</strong>
      <div className="gp-bar">
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

const styles = `
  .gp-logs-page {
    min-height: 100vh;
    background:
      radial-gradient(circle at top center, rgba(212,175,55,0.12), transparent 28%),
      linear-gradient(180deg, #061a18 0%, #071f1c 46%, #061715 100%);
    color: rgba(255,255,255,0.92);
    padding: 26px;
  }

  .gp-logs-shell {
    max-width: 1480px;
    margin: 0 auto;
  }

  .gp-logs-hero,
  .gp-panel {
    border-radius: 26px;
    border: 1px solid rgba(212,175,55,0.22);
    background: rgba(0,0,0,0.26);
    box-shadow: 0 24px 80px rgba(0,0,0,0.35);
  }

  .gp-logs-hero {
    display: flex;
    justify-content: space-between;
    gap: 22px;
    align-items: flex-start;
    padding: 28px;
    margin-bottom: 20px;
  }

  .gp-logs-eyebrow {
    color: rgba(212,175,55,0.72);
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 1.7px;
  }

  .gp-logs-hero h1 {
    margin: 10px 0 0;
    font-size: 42px;
    line-height: 1.05;
    font-weight: 900;
    color: #d4af37;
  }

  .gp-logs-hero p {
    margin: 12px 0 0;
    max-width: 920px;
    color: rgba(244,229,166,0.82);
    font-size: 15px;
    line-height: 1.65;
  }

  .gp-logs-actions,
  .gp-logs-meta {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .gp-logs-actions {
    margin-top: 16px;
  }

  .gp-logs-meta {
    margin-top: 16px;
    color: rgba(255,255,255,0.82);
    font-size: 13px;
  }

  .gp-health-card {
    width: 270px;
    max-width: 100%;
    flex-shrink: 0;
    border-radius: 18px;
    border: 1px solid rgba(54,179,126,0.22);
    background: rgba(54,179,126,0.06);
    padding: 18px;
  }

  .gp-health-card--warn {
    border-color: rgba(255,185,92,0.30);
    background: rgba(255,185,92,0.08);
  }

  .gp-health-card--danger {
    border-color: rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.09);
  }

  .gp-health-card span {
    display: block;
    color: rgba(255,255,255,0.60);
    font-size: 12px;
    font-weight: 800;
  }

  .gp-health-card strong {
    display: block;
    margin-top: 10px;
    color: rgba(255,255,255,0.96);
    font-size: 22px;
    font-weight: 900;
  }

  .gp-health-card small {
    display: block;
    margin-top: 8px;
    color: rgba(255,255,255,0.62);
    font-size: 12px;
  }

  .gp-panel {
    padding: 22px;
    margin-bottom: 20px;
  }

  .gp-panel--focus {
    border-color: rgba(212,175,55,0.32);
    background: rgba(0,0,0,0.31);
  }

  .gp-section-head {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: end;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }

  .gp-section-head h2 {
    margin: 0;
    font-size: 26px;
    line-height: 1.1;
    font-weight: 900;
    color: #f4e5a6;
  }

  .gp-section-head p {
    margin: 6px 0 0;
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

  .gp-btn:disabled {
    opacity: 0.45;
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
    display: grid;
    gap: 8px;
    margin-bottom: 18px;
    border-radius: 18px;
    border: 1px solid rgba(255,92,92,0.34);
    background: rgba(255,92,92,0.09);
    color: #ffb3b3;
    padding: 14px 16px;
    font-weight: 700;
  }

  .gp-filter-grid {
    display: grid;
    grid-template-columns: 1.5fr repeat(4, minmax(150px, 1fr));
    gap: 14px;
    align-items: start;
  }

  .gp-field {
    display: grid;
    gap: 8px;
  }

  .gp-field--module {
    grid-row: span 2;
  }

  .gp-field--search {
    grid-column: span 4;
  }

  .gp-field span {
    color: rgba(212,175,55,0.72);
    font-size: 12px;
    font-weight: 900;
  }

  .gp-field small {
    color: rgba(255,255,255,0.58);
    font-size: 12px;
    line-height: 1.5;
  }

  .gp-field input,
  .gp-field select {
    min-height: 46px;
    width: 100%;
    border-radius: 14px;
    border: 1px solid rgba(212,175,55,0.24);
    background: rgba(0,0,0,0.24);
    color: rgba(255,255,255,0.92);
    outline: none;
    padding: 0 14px;
    font-size: 13px;
    font-weight: 700;
  }

  .gp-intel-grid,
  .gp-summary-grid,
  .gp-record-grid {
    display: grid;
    gap: 14px;
  }

  .gp-intel-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .gp-summary-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .gp-two-columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .gp-record-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .gp-insight-card,
  .gp-summary-card,
  .gp-list-panel,
  .gp-record-card {
    border-radius: 20px;
    border: 1px solid rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.02);
  }

  .gp-insight-card {
    min-height: 126px;
    padding: 16px;
    display: grid;
    align-content: space-between;
    gap: 12px;
  }

  .gp-insight-card span,
  .gp-summary-card span {
    color: rgba(212,175,55,0.76);
    font-size: 12px;
    font-weight: 900;
  }

  .gp-insight-card strong {
    color: #f4e5a6;
    font-size: 22px;
    line-height: 1.15;
    font-weight: 900;
    word-break: break-word;
  }

  .gp-insight-card small {
    color: rgba(255,255,255,0.58);
    font-size: 11px;
    line-height: 1.45;
  }

  .gp-insight-card--danger,
  .gp-summary-card--danger {
    border-color: rgba(255,92,92,0.28);
    background: rgba(255,92,92,0.05);
  }

  .gp-insight-card--warn,
  .gp-summary-card--warn {
    border-color: rgba(255,185,92,0.28);
    background: rgba(255,185,92,0.05);
  }

  .gp-insight-card--medium,
  .gp-summary-card--medium {
    border-color: rgba(95,160,255,0.24);
    background: rgba(95,160,255,0.045);
  }

  .gp-insight-card--ok,
  .gp-summary-card--ok {
    border-color: rgba(54,179,126,0.22);
    background: rgba(54,179,126,0.05);
  }

  .gp-recommendation {
    margin-top: 14px;
    border-radius: 20px;
    border: 1px solid rgba(212,175,55,0.24);
    background: rgba(212,175,55,0.06);
    padding: 16px;
    display: grid;
    gap: 8px;
  }

  .gp-recommendation span {
    color: rgba(212,175,55,0.76);
    font-size: 12px;
    font-weight: 900;
  }

  .gp-recommendation strong {
    color: rgba(255,255,255,0.86);
    font-size: 14px;
    line-height: 1.6;
  }

  .gp-summary-card {
    min-height: 126px;
    padding: 18px;
  }

  .gp-summary-card__top {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    color: rgba(244,229,166,0.92);
    font-size: 13px;
    font-weight: 900;
  }

  .gp-summary-card strong {
    display: block;
    margin-top: 18px;
    color: #f4e5a6;
    font-size: 34px;
    line-height: 1;
    font-weight: 900;
  }

  .gp-bar {
    height: 7px;
    border-radius: 999px;
    background: rgba(212,175,55,0.13);
    overflow: hidden;
    margin-top: 18px;
  }

  .gp-bar i {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: rgba(212,175,55,0.72);
  }

  .gp-list-panel {
    padding: 16px;
  }

  .gp-list-panel h3 {
    margin: 0 0 12px;
    color: #f4e5a6;
    font-size: 17px;
    font-weight: 900;
  }

  .gp-rank-card {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    align-items: center;
    border-radius: 16px;
    border: 1px solid rgba(212,175,55,0.14);
    background: rgba(0,0,0,0.16);
    padding: 13px;
    margin-top: 10px;
  }

  .gp-rank-card strong {
    display: block;
    color: rgba(255,255,255,0.92);
    font-size: 13px;
    font-weight: 900;
  }

  .gp-rank-card span {
    display: block;
    margin-top: 4px;
    color: rgba(255,255,255,0.52);
    font-size: 11px;
    line-height: 1.35;
  }

  .gp-rank-card b {
    color: #f4e5a6;
    font-size: 22px;
  }

  .gp-record-card {
    padding: 16px;
  }

  .gp-record-card__top {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    align-items: flex-start;
  }

  .gp-record-card__top strong {
    display: block;
    color: #f4e5a6;
    font-size: 14px;
    font-weight: 900;
  }

  .gp-record-card__top span:not(.gp-pill) {
    display: block;
    margin-top: 5px;
    color: rgba(255,255,255,0.54);
    font-size: 11px;
  }

  .gp-record-card__meta {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 12px;
  }

  .gp-record-card__meta span {
    border-radius: 999px;
    border: 1px solid rgba(212,175,55,0.16);
    background: rgba(0,0,0,0.14);
    padding: 7px 10px;
    color: rgba(255,255,255,0.66);
    font-size: 11px;
  }

  .gp-record-card__meta b {
    color: rgba(255,255,255,0.92);
  }

  .gp-record-card p {
    margin: 14px 0 0;
    color: rgba(255,255,255,0.68);
    font-size: 13px;
    line-height: 1.55;
  }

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

  .gp-empty {
    border-radius: 16px;
    border: 1px dashed rgba(212,175,55,0.22);
    padding: 18px;
    color: rgba(255,255,255,0.62);
    font-size: 13px;
  }

  .gp-pagination-info {
    color: rgba(255,255,255,0.72);
    font-size: 13px;
  }

  @media (max-width: 1280px) {
    .gp-filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .gp-field--module,
    .gp-field--search {
      grid-column: span 2;
      grid-row: auto;
    }

    .gp-intel-grid,
    .gp-summary-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (max-width: 900px) {
    .gp-logs-page {
      padding: 16px;
    }

    .gp-logs-hero {
      flex-direction: column;
      padding: 22px;
    }

    .gp-health-card {
      width: 100%;
    }

    .gp-filter-grid,
    .gp-intel-grid,
    .gp-summary-grid,
    .gp-two-columns,
    .gp-record-grid {
      grid-template-columns: 1fr;
    }

    .gp-field--module,
    .gp-field--search {
      grid-column: auto;
    }

    .gp-logs-hero h1 {
      font-size: 34px;
    }

    .gp-panel {
      padding: 18px;
    }
  }
`;
