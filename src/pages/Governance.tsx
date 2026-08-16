import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type RoleRow = {
  role: string | null;
  status: string | null;
};

type GovernanceRow = {
  motor: string | null;
  usuario_id: string | null;
  tipo: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  endereco_completo: string | null;
  cidade_nome: string | null;
  status: string | null;
  created_at: string | null;
  cargo_atual: string | null;
  role_atual: string | null;
  is_indicado: boolean | null;
  pontuacao_total: number | null;
  nivel_atual: number | null;
  status_progressao: string | null;
  apto_para_indicacao: boolean | null;
  apto_em: string | null;
  total_interacoes_agenda: number | null;
  total_leituras: number | null;
  total_ciencia: number | null;
  total_download: number | null;
  total_visualizacao: number | null;
  ultima_atividade_agenda: string | null;
  total_score_operacional: number | null;
  semaforo: string | null;
  total_cadastros_30d: number | null;
  media_cadastros_dia: number | null;
  total_producao_30d: number | null;
  ultima_producao_em: string | null;
  dias_sem_produzir: number | null;
  status_global: string | null;
  decisao_global: string | null;
  motor_legado: string | null;
  tipo_motor: string | null;
  status_estrutural: string | null;
  possui_auth: boolean | null;
  possui_users_profile: boolean | null;
  possui_role_ativa: boolean | null;
  possui_indicacao_pendente: boolean | null;
  data_ultima_indicacao: string | null;
  desempenho_publico_historico: string | null;
  desempenho_interno_atual: string | null;
  comparativo_pos_indicacao: string | null;
  decisao_trajetoria: string | null;
};

type ViewMode = "EXECUTIVO" | "CRITICOS" | "DECISAO" | "APTOS" | "PUBLICO" | "INTERNO";
type Tone = "neutral" | "gold" | "danger" | "success" | "blue" | "muted";
type SelectionSource = "priority" | "search" | null;

const ACCESS_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"];

function norm(value: string | null | undefined) {
  return (value || "").trim().toUpperCase();
}

function hasText(value: string | null | undefined) {
  return (value || "").trim().length > 0;
}

function text(value: string | null | undefined, fallback = "SEM DADO") {
  const clean = (value || "").trim();
  return clean.length > 0 ? clean : fallback;
}

function num(value: number | null | undefined) {
  return Number(value || 0);
}

function fmtNumber(value: number | null | undefined) {
  return num(value).toLocaleString("pt-BR");
}

function fmtDecimal(value: number | null | undefined) {
  return num(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtDate(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("pt-BR");
}

function isInternal(row: GovernanceRow) {
  return norm(row.motor) === "INTERNO";
}

function isPublic(row: GovernanceRow) {
  const motor = norm(row.motor);
  return motor === "PUBLICO" || motor === "PÚBLICO";
}

function isCritical(row: GovernanceRow) {
  const status = norm(row.status_global);
  return status.includes("CRITICO") || status.includes("CRÍTICO") || status.includes("RISCO");
}

function hasSovereignDecision(row: GovernanceRow) {
  const decisao = norm(row.decisao_global);
  return decisao.length > 0 && decisao !== "SEM CLASSIFICACAO" && decisao !== "SEM CLASSIFICAÇÃO";
}

function toneFromStatus(value: string | null | undefined): Tone {
  const status = norm(value);
  if (status.includes("CRITICO") || status.includes("CRÍTICO") || status.includes("RISCO")) return "danger";
  if (status.includes("APTO") || status.includes("EVOLU") || status.includes("VERDE")) return "success";
  if (status.includes("PUBLIC") || status.includes("AZUL") || status.includes("NOVO")) return "blue";
  if (status.includes("OBSERV") || status.includes("ACOMP") || status.includes("AMARELO")) return "gold";
  return "muted";
}

function toneFromDecision(value: string | null | undefined): Tone {
  const decisao = norm(value);
  if (decisao.includes("COBRAR") || decisao.includes("CORRIGIR") || decisao.includes("BLOQUEAR")) return "danger";
  if (decisao.includes("INDICAR") || decisao.includes("PROMOVER") || decisao.includes("APROXIMAR")) return "success";
  if (decisao.includes("ACOMP") || decisao.includes("OBSERV") || decisao.includes("MONITOR")) return "gold";
  if (decisao.includes("MANTER")) return "blue";
  return "muted";
}

function aptoLabel(row: GovernanceRow) {
  return row.apto_para_indicacao ? "APTO" : "NÃO APTO";
}

function rowKey(row: GovernanceRow, index: number) {
  return [row.motor, row.usuario_id, row.email, row.phone, row.full_name, index]
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .join("|");
}

function ExecutiveContext({
  person,
  onClose,
  onCopy,
  onNavigateIndicacoes,
}: {
  person: GovernanceRow;
  onClose: () => void;
  onCopy: (value: string | null | undefined) => void;
  onNavigateIndicacoes: () => void;
}) {
  const decisionTone = toneFromDecision(person.decisao_global);
  const statusTone = toneFromStatus(person.status_global);

  return (
    <div className="gp-context-panel">
      <div className="gp-context-panel__head">
        <div>
          <span className="gp-eyebrow">CONTEXTO EXECUTIVO</span>
          <h3>{text(person.full_name, "Nome não informado")}</h3>
          <p>Detalhe sob demanda renderizado com campos soberanos do banco.</p>
        </div>
        <button className="gp-btn gp-btn--ghost gp-btn--sm" type="button" onClick={onClose}>
          Fechar
        </button>
      </div>

      <div className="gp-context-summary">
        <div className={`gp-decision-box gp-decision-box--${decisionTone}`}>
          <span>Decisão soberana</span>
          <strong>{text(person.decisao_global, "SEM DECISÃO GLOBAL")}</strong>
        </div>
        <div className={`gp-decision-box gp-decision-box--${statusTone}`}>
          <span>Status global</span>
          <strong>{text(person.status_global)}</strong>
        </div>
        <div className="gp-decision-box">
          <span>Progressão</span>
          <strong>{text(person.status_progressao)}</strong>
        </div>
        <div className="gp-decision-box">
          <span>Aptidão</span>
          <strong>{aptoLabel(person)}</strong>
        </div>
        <div className={`gp-decision-box gp-decision-box--${toneFromDecision(person.decisao_trajetoria)}`}>
          <span>Decisão de trajetória</span>
          <strong>{text(person.decisao_trajetoria, "ACOMPANHAR")}</strong>
        </div>
        <div className={`gp-decision-box gp-decision-box--${toneFromStatus(person.comparativo_pos_indicacao)}`}>
          <span>Comparativo pós-indicação</span>
          <strong>{text(person.comparativo_pos_indicacao, "SEM BASE")}</strong>
        </div>
      </div>

      <div className="gp-context-grid">
        <div><span>Motor</span><b>{text(person.motor)}</b></div>
        <div><span>Perfil</span><b>{text(person.tipo)}</b></div>
        <div><span>Role atual</span><b>{text(person.role_atual)}</b></div>
        <div><span>Cargo atual</span><b>{text(person.cargo_atual)}</b></div>
        <div><span>Status estrutural</span><b>{text(person.status_estrutural)}</b></div>
        <div><span>Motor legado</span><b>{text(person.motor_legado)}</b></div>
        <div><span>Tipo motor</span><b>{text(person.tipo_motor)}</b></div>
        <div><span>Indicação pendente</span><b>{person.possui_indicacao_pendente ? "SIM" : "NÃO"}</b></div>
        <div><span>Data da última indicação</span><b>{fmtDate(person.data_ultima_indicacao)}</b></div>
        <div><span>Desempenho público histórico</span><b>{text(person.desempenho_publico_historico)}</b></div>
        <div><span>Desempenho interno atual</span><b>{text(person.desempenho_interno_atual)}</b></div>
        <div><span>Cidade</span><b>{text(person.cidade_nome)}</b></div>
        <div><span>Telefone</span><b>{text(person.phone, "Não informado")}</b></div>
        <div><span>E-mail</span><b>{text(person.email, "Não informado")}</b></div>
        <div><span>Endereço</span><b>{text(person.endereco_completo, "Não informado")}</b></div>
        <div><span>Pontuação total</span><b>{fmtNumber(person.pontuacao_total)}</b></div>
        <div><span>Nível</span><b>{fmtNumber(person.nivel_atual)}</b></div>
        <div><span>Agenda</span><b>{fmtNumber(person.total_interacoes_agenda)}</b></div>
        <div><span>Produção 30d</span><b>{fmtNumber(person.total_producao_30d)}</b></div>
        <div><span>Downloads</span><b>{fmtNumber(person.total_download)}</b></div>
        <div><span>Ciência</span><b>{fmtNumber(person.total_ciencia)}</b></div>
        <div><span>Última agenda</span><b>{fmtDate(person.ultima_atividade_agenda)}</b></div>
        <div><span>Última produção</span><b>{fmtDate(person.ultima_producao_em)}</b></div>
      </div>

      <div className="gp-context-actions">
        <button className="gp-btn gp-btn--ghost" type="button" onClick={() => onCopy(person.phone)}>
          Copiar telefone
        </button>
        <button className="gp-btn gp-btn--ghost" type="button" onClick={() => onCopy(person.email)}>
          Copiar e-mail
        </button>
        <button className="gp-btn gp-btn--primary" type="button" onClick={onNavigateIndicacoes}>
          Encaminhar para Indicações
        </button>
      </div>
    </div>
  );
}

export default function Governance() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [rows, setRows] = useState<GovernanceRow[]>([]);
  const [mode, setMode] = useState<ViewMode>("EXECUTIVO");
  const [search, setSearch] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<GovernanceRow | null>(null);
  const [selectionSource, setSelectionSource] = useState<SelectionSource>(null);

  const rolePrincipal = useMemo(() => {
    const active = roles.map((role) => norm(role.role));
    return ACCESS_ROLES.find((role) => active.includes(role)) || text(roles[0]?.role, "SEM ROLE");
  }, [roles]);

  async function loadGovernance() {
    setLoading(true);
    setError(null);

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      setError(`Erro sessão: ${sessionError.message}`);
      setLoading(false);
      return;
    }

    const session = sessionData.session;

    if (!session) {
      setAuthorized(false);
      setLoading(false);
      navigate("/login", { replace: true });
      return;
    }

    const { data: rolesData, error: rolesError } = await supabase
      .schema("gp")
      .from("role_assignments")
      .select("role,status")
      .eq("user_id", session.user.id)
      .eq("status", "ACTIVE");

    if (rolesError) {
      setAuthorized(false);
      setLoading(false);
      navigate("/blocked", { replace: true });
      return;
    }

    const activeRoles = ((rolesData as RoleRow[]) || []).filter((role) => norm(role.status) === "ACTIVE");
    const allowed = activeRoles.some((role) => ACCESS_ROLES.includes(norm(role.role)));

    setRoles(activeRoles);

    if (!allowed) {
      setAuthorized(false);
      setLoading(false);
      navigate("/blocked", { replace: true });
      return;
    }

    setAuthorized(true);

    const { data, error: viewError } = await supabase
      .schema("gp")
      .from("v_governanca_global_usuarios_v2")
      .select(`
        motor,
        usuario_id,
        tipo,
        full_name,
        email,
        phone,
        endereco_completo,
        cidade_nome,
        status,
        created_at,
        cargo_atual,
        role_atual,
        is_indicado,
        pontuacao_total,
        nivel_atual,
        status_progressao,
        apto_para_indicacao,
        apto_em,
        total_interacoes_agenda,
        total_leituras,
        total_ciencia,
        total_download,
        total_visualizacao,
        ultima_atividade_agenda,
        total_score_operacional,
        semaforo,
        total_cadastros_30d,
        media_cadastros_dia,
        total_producao_30d,
        ultima_producao_em,
        dias_sem_produzir,
        status_global,
        decisao_global,
        motor_legado,
        tipo_motor,
        status_estrutural,
        possui_auth,
        possui_users_profile,
        possui_role_ativa,
        possui_indicacao_pendente,
        data_ultima_indicacao,
        desempenho_publico_historico,
        desempenho_interno_atual,
        comparativo_pos_indicacao,
        decisao_trajetoria
      `)
      .order("status_global", { ascending: true, nullsFirst: false })
      .order("apto_para_indicacao", { ascending: false, nullsFirst: false })
      .order("total_interacoes_agenda", { ascending: false, nullsFirst: false })
      .limit(120);

    if (viewError) {
      setRows([]);
      setError(`Erro ao carregar inteligência soberana: ${viewError.message}`);
      setLastUpdatedAt(new Date().toISOString());
      setLoading(false);
      return;
    }

    setRows((data as GovernanceRow[]) || []);
    setLastUpdatedAt(new Date().toISOString());
    setLoading(false);
  }

  useEffect(() => {
    loadGovernance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const internalRows = useMemo(() => rows.filter((row) => isInternal(row)), [rows]);
  const publicRows = useMemo(() => rows.filter((row) => isPublic(row)), [rows]);
  const criticalRows = useMemo(() => rows.filter((row) => isCritical(row)), [rows]);
  const decisionRows = useMemo(() => rows.filter((row) => hasSovereignDecision(row)), [rows]);
  const aptRows = useMemo(() => rows.filter((row) => row.apto_para_indicacao === true), [rows]);
  const publicSignalRows = useMemo(
    () => publicRows.filter((row) => num(row.total_interacoes_agenda) > 0 || hasText(row.status_global)),
    [publicRows],
  );

  const trajectoryCounters = useMemo(
    () => ({
      regrediu: rows.filter((row) => norm(row.comparativo_pos_indicacao) === "REGREDIU_APOS_INDICACAO").length,
      estacionou: rows.filter((row) => norm(row.comparativo_pos_indicacao) === "ESTACIONOU_APOS_INDICACAO").length,
      evoluiu: rows.filter((row) => norm(row.comparativo_pos_indicacao) === "EVOLUIU_APOS_INDICACAO").length,
      pendentes: rows.filter((row) => row.possui_indicacao_pendente === true).length,
    }),
    [rows],
  );

  const filteredExecutiveRows = useMemo(() => {
    if (mode === "CRITICOS") return criticalRows;
    if (mode === "DECISAO") return decisionRows;
    if (mode === "APTOS") return aptRows;
    if (mode === "PUBLICO") return publicRows;
    if (mode === "INTERNO") return internalRows;
    return [...rows].sort((a, b) => {
      if (isCritical(a) !== isCritical(b)) return isCritical(a) ? -1 : 1;
      if (hasSovereignDecision(a) !== hasSovereignDecision(b)) return hasSovereignDecision(a) ? -1 : 1;
      if (a.apto_para_indicacao !== b.apto_para_indicacao) return a.apto_para_indicacao ? -1 : 1;
      return num(b.total_interacoes_agenda) - num(a.total_interacoes_agenda);
    });
  }, [aptRows, criticalRows, decisionRows, internalRows, mode, publicRows, rows]);

  const topPriorities = useMemo(() => filteredExecutiveRows.slice(0, 5), [filteredExecutiveRows]);

  const commandCards = useMemo(
    () => [
      {
        key: "EXECUTIVO" as const,
        label: "Base soberana",
        value: rows.length,
        description: "Total vindo da view global.",
        tone: "blue" as Tone,
      },
      {
        key: "CRITICOS" as const,
        label: "Risco crítico",
        value: criticalRows.length,
        description: "Classificação status_global.",
        tone: criticalRows.length > 0 ? ("danger" as Tone) : ("success" as Tone),
      },
      {
        key: "DECISAO" as const,
        label: "Decisão definida",
        value: decisionRows.length,
        description: "decisao_global preenchida.",
        tone: "gold" as Tone,
      },
      {
        key: "APTOS" as const,
        label: "Aptos reais",
        value: aptRows.length,
        description: "apto_para_indicacao = true.",
        tone: aptRows.length > 0 ? ("success" as Tone) : ("muted" as Tone),
      },
      {
        key: "INTERNO" as const,
        label: "Motor interno",
        value: internalRows.length,
        description: "Estrutura operacional.",
        tone: "neutral" as Tone,
      },
      {
        key: "PUBLICO" as const,
        label: "Motor público",
        value: publicRows.length,
        description: "Engajamento público.",
        tone: "blue" as Tone,
      },
    ],
    [aptRows.length, criticalRows.length, decisionRows.length, internalRows.length, publicRows.length, rows.length],
  );

  const agendaTotals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          interacoes: acc.interacoes + num(row.total_interacoes_agenda),
          leituras: acc.leituras + num(row.total_leituras),
          downloads: acc.downloads + num(row.total_download),
          ciencias: acc.ciencias + num(row.total_ciencia),
          visualizacoes: acc.visualizacoes + num(row.total_visualizacao),
        }),
        { interacoes: 0, leituras: 0, downloads: 0, ciencias: 0, visualizacoes: 0 },
      ),
    [rows],
  );

  const operationalTotals = useMemo(
    () =>
      internalRows.reduce(
        (acc, row) => ({
          score: acc.score + num(row.total_score_operacional),
          producao: acc.producao + num(row.total_producao_30d),
          cadastros: acc.cadastros + num(row.total_cadastros_30d),
          media: acc.media + num(row.media_cadastros_dia),
        }),
        { score: 0, producao: 0, cadastros: 0, media: 0 },
      ),
    [internalRows],
  );

  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (query.length < 2) return [];

    return rows
      .filter((row) =>
        [
          row.full_name,
          row.email,
          row.phone,
          row.tipo,
          row.role_atual,
          row.cargo_atual,
          row.motor,
          row.cidade_nome,
          row.status_global,
          row.decisao_global,
          row.status_progressao,
          row.semaforo,
          row.status_estrutural,
          row.motor_legado,
          row.tipo_motor,
          row.desempenho_publico_historico,
          row.desempenho_interno_atual,
          row.comparativo_pos_indicacao,
          row.decisao_trajetoria,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 8);
  }, [rows, search]);

  function selectPerson(row: GovernanceRow, source: SelectionSource) {
    setSelectedPerson(row);
    setSelectionSource(source);
  }

  function clearSelected() {
    setSelectedPerson(null);
    setSelectionSource(null);
  }

  async function copyText(value: string | null | undefined) {
    const clean = (value || "").trim();
    if (!clean) return;

    try {
      await navigator.clipboard.writeText(clean);
      setError(null);
    } catch {
      setError("Não foi possível copiar automaticamente. Copie manualmente.");
    }
  }

  if (loading) {
    return (
      <div className="gp-governance-page">
        <div className="gp-loading-card">
          <span className="gp-eyebrow">GOVERNANÇA ESTRATÉGICA</span>
          <h1>Carregando inteligência soberana</h1>
          <p>Renderizando dados consolidados do banco.</p>
        </div>
        <style>{styles}</style>
      </div>
    );
  }

  if (!authorized) return null;

  return (
    <div className="gp-governance-page">
      <div className="gp-governance-shell">
        <header className="gp-hero">
          <div>
            <span className="gp-eyebrow">GOVERNANÇA ESTRATÉGICA</span>
            <h1>Central Executiva Soberana</h1>
            <p>
              Página de decisão para superiores. O front não cria regra operacional: apenas renderiza
              status_global, decisao_global, aptidão, progressão, motores e engajamento vindos do banco.
            </p>
            <div className="gp-meta-row">
              <span>Acesso: <b>{rolePrincipal}</b></span>
              <span>Fonte: <b>gp.v_governanca_global_usuarios_v2</b></span>
              <span>Atualizado: <b>{fmtDate(lastUpdatedAt)}</b></span>
            </div>
          </div>
          <div className="gp-hero-actions">
            <button className="gp-btn gp-btn--ghost" type="button" onClick={() => navigate("/dashboard")}>
              Dashboard
            </button>
            <button className="gp-btn gp-btn--primary" type="button" onClick={loadGovernance}>
              Recarregar
            </button>
          </div>
        </header>

        {error ? <div className="gp-alert gp-alert--error">{error}</div> : null}

        <section className="gp-section gp-section--compact">
          <div className="gp-section-head">
            <div>
              <span className="gp-eyebrow">COMANDO EXECUTIVO</span>
              <h2>Sinais, exceções e decisão</h2>
              <p>Sem lista infinita. Use os recortes para ver apenas o que exige decisão superior.</p>
            </div>
          </div>

          <div className="gp-command-grid">
            {commandCards.map((card) => (
              <button
                key={card.key}
                className={`gp-command-card gp-card--${card.tone} ${mode === card.key ? "is-active" : ""}`}
                type="button"
                onClick={() => {
                  setMode(card.key);
                  clearSelected();
                }}
              >
                <span>{card.label}</span>
                <strong>{fmtNumber(card.value)}</strong>
                <small>{card.description}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section-head gp-section-head--inline">
            <div>
              <span className="gp-eyebrow">PRIORIDADES SOBERANAS</span>
              <h2>Top 5 do recorte selecionado</h2>
              <p>Cards compactos com decisão e status calculados no banco.</p>
            </div>
            <span className="gp-counter">{fmtNumber(topPriorities.length)} exibido(s)</span>
          </div>

          {topPriorities.length === 0 ? (
            <div className="gp-empty">Nenhuma prioridade encontrada para este recorte.</div>
          ) : (
            <div className="gp-priority-list">
              {topPriorities.map((row, index) => (
                <button
                  type="button"
                  key={rowKey(row, index)}
                  className="gp-priority-item"
                  onClick={() => selectPerson(row, "priority")}
                >
                  <div className="gp-priority-main">
                    <span className="gp-rank">#{index + 1}</span>
                    <div>
                      <h3>{text(row.full_name, "Nome não informado")}</h3>
                      <p>{text(row.motor)} · {text(row.status_estrutural)} · {text(row.tipo)} · {text(row.cidade_nome, "Sem cidade")}</p>
                    </div>
                  </div>

                  <div className="gp-priority-decision">
                    <span>Decisão</span>
                    <b>{text(row.decisao_trajetoria, text(row.decisao_global, "SEM DECISÃO GLOBAL"))}</b>
                  </div>

                  <div className="gp-priority-status">
                    <span className={`gp-chip gp-chip--${toneFromStatus(row.status_global)}`}>{text(row.status_global)}</span>
                    <span className={`gp-chip gp-chip--${row.apto_para_indicacao ? "success" : "muted"}`}>{aptoLabel(row)}</span>
                    <span className="gp-chip gp-chip--muted">Nível {fmtNumber(row.nivel_atual)}</span>
                    <span className={`gp-chip gp-chip--${toneFromStatus(row.comparativo_pos_indicacao)}`}>{text(row.comparativo_pos_indicacao, "SEM BASE")}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {selectedPerson && selectionSource === "priority" ? (
            <ExecutiveContext
              person={selectedPerson}
              onClose={clearSelected}
              onCopy={copyText}
              onNavigateIndicacoes={() => navigate("/indicacoes")}
            />
          ) : null}
        </section>

        <section className="gp-section gp-section--compact">
          <div className="gp-section-head">
            <div>
              <span className="gp-eyebrow">INTELIGÊNCIA CONSOLIDADA</span>
              <h2>Indicadores executivos</h2>
              <p>Resumo de leitura vindo dos campos consolidados da view global.</p>
            </div>
          </div>

          <div className="gp-kpi-grid">
            <div className="gp-kpi-card"><span>Score interno</span><b>{fmtNumber(operationalTotals.score)}</b><small>total_score_operacional</small></div>
            <div className="gp-kpi-card"><span>Produção interna</span><b>{fmtNumber(operationalTotals.producao)}</b><small>total_producao_30d</small></div>
            <div className="gp-kpi-card"><span>Cadastros internos</span><b>{fmtNumber(operationalTotals.cadastros)}</b><small>total_cadastros_30d</small></div>
            <div className="gp-kpi-card"><span>Média cadastros/dia</span><b>{fmtDecimal(internalRows.length ? operationalTotals.media / internalRows.length : 0)}</b><small>media_cadastros_dia</small></div>
            <div className="gp-kpi-card"><span>Interações Agenda</span><b>{fmtNumber(agendaTotals.interacoes)}</b><small>total_interacoes_agenda</small></div>
            <div className="gp-kpi-card"><span>Downloads</span><b>{fmtNumber(agendaTotals.downloads)}</b><small>total_download</small></div>
            <div className="gp-kpi-card"><span>Ciência</span><b>{fmtNumber(agendaTotals.ciencias)}</b><small>total_ciencia</small></div>
            <div className="gp-kpi-card"><span>Públicos com sinal</span><b>{fmtNumber(publicSignalRows.length)}</b><small>status/engajamento público</small></div>
            <div className="gp-kpi-card"><span>Regrediu após indicação</span><b>{fmtNumber(trajectoryCounters.regrediu)}</b><small>comparativo_pos_indicacao</small></div>
            <div className="gp-kpi-card"><span>Estacionou após indicação</span><b>{fmtNumber(trajectoryCounters.estacionou)}</b><small>comparativo_pos_indicacao</small></div>
            <div className="gp-kpi-card"><span>Evoluiu após indicação</span><b>{fmtNumber(trajectoryCounters.evoluiu)}</b><small>comparativo_pos_indicacao</small></div>
            <div className="gp-kpi-card"><span>Indicações pendentes</span><b>{fmtNumber(trajectoryCounters.pendentes)}</b><small>possui_indicacao_pendente</small></div>
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section-head gp-section-head--inline">
            <div>
              <span className="gp-eyebrow">CONSULTA SOB DEMANDA</span>
              <h2>Busca executiva</h2>
              <p>Consulta humana limitada. Nada é listado automaticamente.</p>
            </div>
            <span className="gp-counter">{search.trim().length >= 2 ? `${fmtNumber(searchResults.length)} resultado(s)` : "Aguardando busca"}</span>
          </div>

          <div className="gp-search-box">
            <input
              className="gp-input"
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                if (selectionSource === "search") clearSelected();
              }}
              placeholder="Buscar nome, e-mail, telefone, status, decisão, perfil ou cidade..."
            />
            <button className="gp-btn gp-btn--ghost" type="button" onClick={() => setSearch("")}>
              Limpar
            </button>
          </div>

          {search.trim().length < 2 ? (
            <div className="gp-empty">Digite pelo menos 2 caracteres. Nenhum usuário aparece sem busca ativa.</div>
          ) : searchResults.length === 0 ? (
            <div className="gp-empty">Nenhum resultado encontrado.</div>
          ) : (
            <div className="gp-search-results">
              {searchResults.map((row, index) => (
                <button
                  key={rowKey(row, index)}
                  className="gp-search-card"
                  type="button"
                  onClick={() => selectPerson(row, "search")}
                >
                  <strong>{text(row.full_name, "Nome não informado")}</strong>
                  <span>{text(row.motor)} · {text(row.tipo)} · {text(row.cidade_nome, "Sem cidade")}</span>
                  <small>{text(row.status_global)} · {text(row.comparativo_pos_indicacao, "SEM BASE")} · {text(row.decisao_trajetoria, text(row.decisao_global, "SEM DECISÃO GLOBAL"))}</small>
                </button>
              ))}
            </div>
          )}

          {selectedPerson && selectionSource === "search" ? (
            <ExecutiveContext
              person={selectedPerson}
              onClose={clearSelected}
              onCopy={copyText}
              onNavigateIndicacoes={() => navigate("/indicacoes")}
            />
          ) : null}
        </section>
      </div>

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .gp-governance-page {
    min-height: 100vh;
    padding: 24px;
    color: rgba(255,255,255,0.92);
    background:
      radial-gradient(circle at 18% 0%, rgba(212,175,55,0.10), transparent 30%),
      linear-gradient(180deg, #061a18 0%, #04110f 100%);
  }

  .gp-governance-shell {
    width: min(1320px, 100%);
    margin: 0 auto;
  }

  .gp-hero,
  .gp-section,
  .gp-loading-card {
    border: 1px solid rgba(212,175,55,0.18);
    border-radius: 24px;
    background: rgba(2,12,10,0.76);
    box-shadow: 0 18px 56px rgba(0,0,0,0.30);
    backdrop-filter: blur(10px);
  }

  .gp-loading-card {
    width: min(680px, 100%);
    margin: 110px auto 0;
    padding: 26px;
  }

  .gp-loading-card h1 {
    margin: 8px 0;
    color: #d4af37;
    font-size: 30px;
    line-height: 1.08;
  }

  .gp-loading-card p {
    margin: 0;
    color: rgba(244,229,166,0.70);
  }

  .gp-hero {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 18px;
    align-items: start;
    padding: 28px;
    margin-bottom: 18px;
  }

  .gp-eyebrow {
    display: inline-flex;
    color: rgba(212,175,55,0.72);
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 1.6px;
  }

  .gp-hero h1 {
    margin: 8px 0 10px;
    color: #d4af37;
    font-size: clamp(34px, 4vw, 48px);
    line-height: 1.02;
    font-weight: 950;
    letter-spacing: -1.2px;
  }

  .gp-hero p,
  .gp-section-head p,
  .gp-context-panel p {
    margin: 0;
    max-width: 860px;
    color: rgba(244,229,166,0.72);
    font-size: 13px;
    line-height: 1.55;
  }

  .gp-meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }

  .gp-meta-row span {
    border: 1px solid rgba(212,175,55,0.18);
    border-radius: 999px;
    background: rgba(255,255,255,0.025);
    color: rgba(244,229,166,0.78);
    padding: 7px 10px;
    font-size: 11px;
    font-weight: 800;
  }

  .gp-hero-actions,
  .gp-context-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: flex-end;
  }

  .gp-section {
    padding: 22px;
    margin-bottom: 18px;
  }

  .gp-section--compact {
    padding: 20px;
  }

  .gp-section-head {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    align-items: flex-end;
    margin-bottom: 14px;
  }

  .gp-section-head--inline {
    flex-wrap: wrap;
  }

  .gp-section-head h2 {
    margin: 4px 0;
    color: #ffd45f;
    font-size: 24px;
    line-height: 1.1;
    font-weight: 950;
    letter-spacing: -0.4px;
  }

  .gp-counter {
    color: rgba(244,229,166,0.72);
    font-size: 12px;
    font-weight: 900;
  }

  .gp-command-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
  }

  .gp-command-card,
  .gp-kpi-card,
  .gp-priority-item,
  .gp-context-panel,
  .gp-context-grid div,
  .gp-decision-box,
  .gp-search-card,
  .gp-empty {
    border: 1px solid rgba(212,175,55,0.16);
    border-radius: 18px;
    background: rgba(255,255,255,0.025);
  }

  .gp-command-card {
    min-height: 124px;
    padding: 15px;
    text-align: left;
    color: rgba(255,255,255,0.90);
    cursor: pointer;
    transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
  }

  .gp-command-card:hover,
  .gp-priority-item:hover,
  .gp-search-card:hover,
  .gp-btn:hover {
    transform: translateY(-1px);
  }

  .gp-command-card.is-active {
    border-color: rgba(255,212,95,0.48);
    box-shadow: 0 0 0 2px rgba(255,212,95,0.12), 0 16px 40px rgba(0,0,0,0.28);
  }

  .gp-command-card span,
  .gp-kpi-card span,
  .gp-context-grid span,
  .gp-decision-box span {
    display: block;
    color: rgba(244,229,166,0.66);
    font-size: 11px;
    font-weight: 900;
  }

  .gp-command-card strong {
    display: block;
    margin-top: 10px;
    color: #ffe08a;
    font-size: 30px;
    line-height: 1;
    font-weight: 950;
  }

  .gp-command-card small,
  .gp-kpi-card small,
  .gp-search-card small {
    display: block;
    margin-top: 10px;
    color: rgba(255,255,255,0.58);
    font-size: 11px;
    line-height: 1.45;
  }

  .gp-card--danger { border-color: rgba(255,92,92,0.34); background: rgba(255,92,92,0.08); }
  .gp-card--success { border-color: rgba(54,179,126,0.30); background: rgba(54,179,126,0.07); }
  .gp-card--blue { border-color: rgba(68,173,255,0.26); background: rgba(68,173,255,0.06); }
  .gp-card--gold { border-color: rgba(212,175,55,0.32); background: rgba(212,175,55,0.08); }
  .gp-card--neutral { border-color: rgba(212,175,55,0.18); }
  .gp-card--muted { opacity: 0.88; }

  .gp-priority-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .gp-priority-item {
    display: grid;
    grid-template-columns: 1.15fr 1fr auto;
    gap: 14px;
    align-items: center;
    width: 100%;
    padding: 14px;
    text-align: left;
    color: rgba(255,255,255,0.90);
    cursor: pointer;
    transition: transform .16s ease, border-color .16s ease, background .16s ease;
  }

  .gp-priority-main {
    display: flex;
    gap: 12px;
    align-items: center;
    min-width: 0;
  }

  .gp-rank {
    display: inline-flex;
    width: 34px;
    height: 34px;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    background: rgba(212,175,55,0.10);
    color: #ffd45f;
    font-size: 12px;
    font-weight: 950;
    flex: 0 0 auto;
  }

  .gp-priority-item h3 {
    margin: 0;
    color: #ffe08a;
    font-size: 16px;
    line-height: 1.15;
    font-weight: 950;
  }

  .gp-priority-item p,
  .gp-priority-decision span {
    margin: 5px 0 0;
    color: rgba(244,229,166,0.64);
    font-size: 12px;
  }

  .gp-priority-decision b {
    display: block;
    margin-top: 5px;
    color: rgba(255,255,255,0.92);
    font-size: 13px;
    line-height: 1.35;
  }

  .gp-priority-status {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 7px;
  }

  .gp-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid rgba(212,175,55,0.18);
    border-radius: 999px;
    padding: 6px 9px;
    font-size: 10px;
    font-weight: 950;
    white-space: nowrap;
  }

  .gp-chip--danger, .gp-decision-box--danger { border-color: rgba(255,92,92,0.35); background: rgba(255,92,92,0.08); color: #ffb0b0; }
  .gp-chip--success, .gp-decision-box--success { border-color: rgba(54,179,126,0.34); background: rgba(54,179,126,0.08); color: #a3f4cb; }
  .gp-chip--blue, .gp-decision-box--blue { border-color: rgba(68,173,255,0.30); background: rgba(68,173,255,0.07); color: #addaff; }
  .gp-chip--gold, .gp-decision-box--gold { border-color: rgba(212,175,55,0.34); background: rgba(212,175,55,0.08); color: #f4e5a6; }
  .gp-chip--muted, .gp-decision-box--muted { border-color: rgba(212,175,55,0.16); background: rgba(255,255,255,0.025); color: rgba(244,229,166,0.78); }

  .gp-context-panel {
    margin-top: 14px;
    padding: 18px;
    background: rgba(0,0,0,0.22);
  }

  .gp-context-panel__head {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    align-items: flex-start;
    margin-bottom: 14px;
  }

  .gp-context-panel h3 {
    margin: 6px 0;
    color: #ffe08a;
    font-size: 22px;
    line-height: 1.08;
    font-weight: 950;
  }

  .gp-context-summary {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 12px;
  }

  .gp-decision-box {
    padding: 13px;
  }

  .gp-decision-box strong {
    display: block;
    margin-top: 7px;
    color: rgba(255,255,255,0.92);
    font-size: 13px;
    line-height: 1.35;
  }

  .gp-context-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  .gp-context-grid div {
    min-height: 72px;
    padding: 12px;
  }

  .gp-context-grid b {
    display: block;
    margin-top: 7px;
    color: rgba(255,255,255,0.90);
    font-size: 13px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .gp-context-actions {
    justify-content: flex-start;
    margin-top: 14px;
  }

  .gp-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .gp-kpi-card {
    min-height: 112px;
    padding: 15px;
  }

  .gp-kpi-card b {
    display: block;
    margin-top: 10px;
    color: #ffe08a;
    font-size: 30px;
    line-height: 1;
    font-weight: 950;
  }

  .gp-search-box {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 10px;
    margin-bottom: 12px;
  }

  .gp-input {
    width: 100%;
    border: 1px solid rgba(212,175,55,0.22);
    border-radius: 14px;
    background: rgba(0,0,0,0.24);
    color: rgba(255,255,255,0.92);
    outline: none;
    padding: 12px 13px;
    font-size: 13px;
    font-weight: 800;
  }

  .gp-input::placeholder {
    color: rgba(255,255,255,0.34);
  }

  .gp-search-results {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .gp-search-card {
    padding: 14px;
    text-align: left;
    color: rgba(255,255,255,0.88);
    cursor: pointer;
  }

  .gp-search-card strong {
    display: block;
    color: #ffe08a;
    font-size: 15px;
    font-weight: 950;
  }

  .gp-search-card span {
    display: block;
    margin-top: 5px;
    color: rgba(244,229,166,0.70);
    font-size: 12px;
  }

  .gp-btn {
    border: 0;
    border-radius: 13px;
    padding: 10px 13px;
    font-size: 12px;
    font-weight: 950;
    cursor: pointer;
    transition: transform .16s ease;
  }

  .gp-btn--sm {
    padding: 8px 11px;
  }

  .gp-btn--primary {
    background: linear-gradient(135deg, #c99520, #f3d36b);
    color: #061a18;
  }

  .gp-btn--ghost {
    border: 1px solid rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.035);
    color: #f4e5a6;
  }

  .gp-alert,
  .gp-empty {
    border-radius: 16px;
    padding: 14px;
    font-size: 13px;
    font-weight: 850;
  }

  .gp-alert {
    margin-bottom: 16px;
  }

  .gp-alert--error {
    border: 1px solid rgba(255,92,92,0.28);
    background: rgba(255,92,92,0.10);
    color: #ffb1b1;
  }

  .gp-empty {
    color: rgba(244,229,166,0.72);
  }

  @media (max-width: 1180px) {
    .gp-command-grid,
    .gp-kpi-grid,
    .gp-context-grid,
    .gp-context-summary {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .gp-priority-item {
      grid-template-columns: 1fr;
    }

    .gp-priority-status {
      justify-content: flex-start;
    }
  }

  @media (max-width: 760px) {
    .gp-governance-page {
      padding: 14px;
    }

    .gp-hero,
    .gp-section,
    .gp-context-panel {
      padding: 16px;
      border-radius: 20px;
    }

    .gp-hero,
    .gp-command-grid,
    .gp-kpi-grid,
    .gp-context-grid,
    .gp-context-summary,
    .gp-search-results,
    .gp-search-box {
      grid-template-columns: 1fr;
    }

    .gp-hero-actions,
    .gp-context-panel__head {
      justify-content: flex-start;
      flex-direction: column;
    }

    .gp-hero h1 {
      font-size: 32px;
    }
  }
`;
