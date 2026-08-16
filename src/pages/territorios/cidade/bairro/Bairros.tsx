import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../../lib/supabase";
import { useAuth } from "../../../../contexts/AuthContext";

const SUPERIOR_ROLES = new Set(["CIO", "CIO_ADJ", "COORD_GERAL"]);

type ViewRow = Record<string, unknown>;
type Tone = "soft" | "info" | "ok" | "warn";

type StatusCard = {
  label: string;
  value: string;
  tone: Tone;
};

type BairroRankingItem = {
  id: string;
  nome: string;
  total: number;
};

type OperadorRankingItem = {
  id: string;
  nome: string;
  perfil: string;
  total: number;
};

type MetricsState = {
  loading: boolean;
  error: string | null;
  bairrosComProducao: number;
  cadastros30d: number;
  operadoresAtivos: number;
  improdutivos: number;
  rankingBairros: BairroRankingItem[];
  rankingOperadores: OperadorRankingItem[];
};

const initialMetrics: MetricsState = {
  loading: true,
  error: null,
  bairrosComProducao: 0,
  cadastros30d: 0,
  operadoresAtivos: 0,
  improdutivos: 0,
  rankingBairros: [],
  rankingOperadores: [],
};

function asText(value: unknown, fallback = "—") {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return fallback;
}

function asNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function sameCity(row: ViewRow, cidadeId?: string) {
  if (!cidadeId) return true;
  if ("cidade_id" in row) return String(row.cidade_id) === cidadeId;
  return true;
}

function firstText(row: ViewRow, keys: string[], fallback = "—") {
  for (const key of keys) {
    if (key in row) {
      const value = asText(row[key], "");
      if (value) return value;
    }
  }
  return fallback;
}

function firstNumber(row: ViewRow, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      const value = asNumber(row[key]);
      if (value > 0) return value;
    }
  }
  return 0;
}

function toBairroRanking(rows: ViewRow[], cidadeId?: string): BairroRankingItem[] {
  return rows
    .filter((row) => sameCity(row, cidadeId))
    .map((row, index) => ({
      id: firstText(row, ["bairro_id", "territorio_id", "id"], String(index)),
      nome: firstText(row, ["bairro_nome", "nome_bairro", "bairro", "nome", "territorio_nome"], "Bairro sem nome"),
      total: firstNumber(row, [
        "total_30d",
        "cadastros_30d",
        "total_cadastros_30d",
        "total_eleitores_30d",
        "producao_30d",
        "total",
      ]),
    }))
    .sort((a, b) => b.total - a.total);
}

function toOperatorRanking(rows: ViewRow[], cidadeId?: string): OperadorRankingItem[] {
  return rows
    .filter((row) => sameCity(row, cidadeId))
    .map((row, index) => ({
      id: firstText(row, ["user_id", "operador_id", "created_by_user_id", "id"], String(index)),
      nome: firstText(row, ["nome", "full_name", "operador_nome", "display_name", "name"], "Operador sem nome"),
      perfil: firstText(row, ["perfil", "role", "cargo", "tipo", "funcao"], "Perfil não informado"),
      total: firstNumber(row, [
        "total_30d",
        "cadastros_30d",
        "total_cadastros_30d",
        "total_eleitores_30d",
        "producao_30d",
        "total",
      ]),
    }))
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);
}

export default function Bairros() {
  const navigate = useNavigate();
  const { cidadeId } = useParams();
  const { roles, loading: authLoading } = useAuth();
  const isSuperior = useMemo(
    () => roles.some((role) => SUPERIOR_ROLES.has(role)),
    [roles],
  );
  const [metrics, setMetrics] = useState<MetricsState>(initialMetrics);

  useEffect(() => {
    let alive = true;

    async function loadMetrics() {
      if (!cidadeId || authLoading) return;

      if (!isSuperior) {
        setMetrics({ ...initialMetrics, loading: false });
        return;
      }

      setMetrics((current) => ({ ...current, loading: true, error: null }));

      const [bairrosResult, operacionaisResult, producaoResult, improdutivosResult] = await Promise.all([
        supabase.schema("gp").from("v_ranking_bairros_30d").select("*").eq("cidade_id", cidadeId),
        supabase.schema("gp").from("v_operacionais_ativos").select("*").eq("cidade_id", cidadeId),
        supabase.schema("gp").from("v_ranking_producao_30d_oficial").select("*").eq("cidade_id", cidadeId),
        supabase.schema("gp").from("v_intel_rastreamento_improdutivos_oficial").select("*").eq("coordenacao_id", cidadeId),
      ]);

      if (!alive) return;

      const firstError =
        bairrosResult.error || operacionaisResult.error || producaoResult.error || improdutivosResult.error;

      if (firstError) {
        setMetrics({ ...initialMetrics, loading: false, error: firstError.message });
        return;
      }

      const rankingBairrosCompleto = toBairroRanking(
        (bairrosResult.data ?? []) as ViewRow[],
        cidadeId,
      );
      const operacionaisRows = ((operacionaisResult.data ?? []) as ViewRow[]).filter((row) => sameCity(row, cidadeId));
      const producaoRows = ((producaoResult.data ?? []) as ViewRow[]).filter((row) => sameCity(row, cidadeId));
      const improdutivosRows = ((improdutivosResult.data ?? []) as ViewRow[]).filter((row) => sameCity(row, cidadeId));

      const rankingOperadores = toOperatorRanking(producaoRows, cidadeId);

      setMetrics({
        loading: false,
        error: null,
        bairrosComProducao: rankingBairrosCompleto.length,
        cadastros30d: rankingBairrosCompleto.reduce((sum, item) => sum + item.total, 0),
        operadoresAtivos: operacionaisRows.length,
        improdutivos: improdutivosRows.length,
        rankingBairros: rankingBairrosCompleto.slice(0, 10),
        rankingOperadores,
      });
    }

    void loadMetrics();

    return () => {
      alive = false;
    };
  }, [authLoading, cidadeId, isSuperior]);

  const status = metrics.loading
    ? "Carregando"
    : metrics.error
      ? "Erro"
      : metrics.cadastros30d > 0
        ? "Operando"
        : "Sem produção";

  const statusCards: StatusCard[] = [
    { label: "Bairros com produção", value: String(metrics.bairrosComProducao), tone: "soft" },
    { label: "Cadastros 30 dias", value: String(metrics.cadastros30d), tone: "info" },
    { label: "Operadores ativos", value: String(metrics.operadoresAtivos), tone: "ok" },
    { label: "Status", value: status, tone: metrics.error ? "warn" : "soft" },
  ];

  const topBairro = useMemo(() => metrics.rankingBairros[0], [metrics.rankingBairros]);

  if (!cidadeId) {
    return (
      <div className="gp-page">
        <main className="gp-card">
          <section className="gp-card-soft">
            <h1>Bairros indisponíveis</h1>
            <p className="gp-muted">
              Não foi possível identificar a cidade para carregar a inteligência territorial de bairros.
            </p>

            <div className="gp-section">
              <button className="gp-btn" type="button" onClick={() => navigate("/territorios")}>
                ← Voltar
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="gp-page">
        <main className="gp-card">Validando acesso territorial...</main>
      </div>
    );
  }

  if (!isSuperior) {
    return (
      <div className="gp-dash-page">
        <div className="gp-dash-shell">
          <header className="gp-hero">
            <div className="gp-hero__content">
              <div className="gp-hero__eyebrow">OPERAÇÃO TERRITORIAL</div>
              <h1 className="gp-hero__title">Cadastro por Bairros</h1>
              <p className="gp-hero__subtitle">
                Área operacional para cadastro no território autorizado. Rankings e avaliações
                permanecem disponíveis somente aos níveis superiores previstos.
              </p>
              <div className="gp-hero__actions">
                <button
                  className="gp-btn gp-btn--primary"
                  type="button"
                  onClick={() => navigate(`/territorios/cidade/${cidadeId}`)}
                >
                  Voltar ao Hub da Cidade
                </button>
                <button
                  className="gp-btn gp-btn--primary"
                  type="button"
                  onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=bairro`)}
                >
                  Cadastrar eleitor
                </button>
              </div>
            </div>
          </header>
        </div>
      </div>
    );
  }

  const handleCadastrarEleitor = () => {
    navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=bairro`);
  };

  return (
    <div className="gp-dash-page">
      <div className="gp-dash-shell">
        <header className="gp-hero">
          <div className="gp-hero__content">
            <div className="gp-hero__eyebrow">GESTÃO TERRITORIAL</div>
            <h1 className="gp-hero__title">Central de Bairros</h1>
            <p className="gp-hero__subtitle">
              Dashboard urbana do GPV4 para leitura real de produção por bairro, operadores ativos,
              ranking territorial e alertas de improdutividade.
            </p>

            <div className="gp-hero__roles">
              <span className="gp-role-pill">VIEW OFICIAL: v_ranking_bairros_30d</span>
              <span className="gp-role-pill">WRITER ÚNICO PRESERVADO</span>
            </div>

            <div className="gp-hero__actions">
              <button
                className="gp-btn gp-btn--primary"
                type="button"
                onClick={() => navigate(`/territorios/cidade/${cidadeId}`)}
              >
                Voltar ao Hub da Cidade
              </button>

              <button className="gp-btn gp-btn--primary" type="button" onClick={handleCadastrarEleitor}>
                Cadastrar eleitor
              </button>
            </div>

            {metrics.error ? (
              <div className="gp-alert gp-alert--error">
                Falha ao carregar métricas de bairros: {metrics.error}
              </div>
            ) : null}
          </div>

          <div className="gp-hero__status-grid">
            {statusCards.map((card) => (
              <div key={card.label} className={`gp-hero-status-card gp-hero-status-card--${card.tone}`}>
                <div className="gp-hero-status-card__label">{card.label}</div>
                <div className="gp-hero-status-card__value">{metrics.loading ? "..." : card.value}</div>
              </div>
            ))}
          </div>
        </header>

        <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Resumo Executivo Urbano</h2>
              <p>Leitura de bairros com base nas views oficiais aprovadas no backend.</p>
            </div>
          </div>

          <div className="gp-command-grid">
            <div className="gp-command-card">
              <div className="gp-command-card__label">Bairros com produção</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : metrics.bairrosComProducao}</div>
              <div className="gp-command-card__meta">Territórios urbanos com produção nos últimos 30 dias.</div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Produção urbana 30d</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : metrics.cadastros30d}</div>
              <div className="gp-command-card__meta">Soma oficial do ranking de bairros no recorte de 30 dias.</div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Improdutivos</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : metrics.improdutivos}</div>
              <div className="gp-command-card__meta">Rastreamento oficial de operadores sem produção.</div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Bairro destaque</div>
              <div className="gp-command-card__value gp-command-card__value--text">
                {metrics.loading ? "..." : topBairro?.nome ?? "—"}
              </div>
              <div className="gp-command-card__meta">
                {topBairro ? `${topBairro.total} cadastros no período.` : "Sem bairro com produção no período."}
              </div>
            </div>
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Ranking de Bairros 30 dias</h2>
              <p>Ranking oficial urbano por produção territorial.</p>
            </div>
          </div>

          <div className="gp-panel">
            <div className="gp-ranking-list">
              {metrics.loading ? (
                <div className="gp-empty">Carregando ranking de bairros...</div>
              ) : metrics.rankingBairros.length === 0 ? (
                <div className="gp-empty">Nenhum bairro com produção identificada nos últimos 30 dias.</div>
              ) : (
                metrics.rankingBairros.map((item, index) => (
                  <div className="gp-ranking-row" key={item.id}>
                    <div className="gp-ranking-row__left">
                      <span className="gp-ranking-pos">{String(index + 1).padStart(2, "0")}</span>
                      <span className="gp-ranking-name">{item.nome}</span>
                    </div>

                    <strong className="gp-ranking-value">{item.total}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Ranking Operacional 30 dias</h2>
              <p>Operadores com produção real vinculada ao recorte da cidade.</p>
            </div>
          </div>

          <div className="gp-panel">
            <div className="gp-ranking-list">
              {metrics.loading ? (
                <div className="gp-empty">Carregando operadores...</div>
              ) : metrics.rankingOperadores.length === 0 ? (
                <div className="gp-empty">Nenhum operador com produção identificada nos últimos 30 dias.</div>
              ) : (
                metrics.rankingOperadores.map((item, index) => (
                  <div className="gp-ranking-row" key={item.id}>
                    <div className="gp-ranking-row__left">
                      <span className="gp-ranking-pos">{String(index + 1).padStart(2, "0")}</span>
                      <span>
                        <span className="gp-ranking-name">{item.nome}</span>
                        <span className="gp-ranking-meta">{item.perfil}</span>
                      </span>
                    </div>

                    <strong className="gp-ranking-value">{item.total}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
