import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../../lib/supabase";
import { useAuth } from "../../../../contexts/AuthContext";

const SUPERIOR_ROLES = new Set(["CIO", "CIO_ADJ", "COORD_GERAL"]);

type Tone = "soft" | "info" | "ok" | "warn";
type ViewRow = Record<string, unknown>;

type StatusCard = {
  label: string;
  value: string;
  tone: Tone;
};

type RankingItem = {
  id: string;
  nome: string;
  total: number;
};

type MetricsState = {
  loading: boolean;
  error: string | null;
  ranking: RankingItem[];
  cadastros30d: number;
};

const initialMetrics: MetricsState = {
  loading: true,
  error: null,
  ranking: [],
  cadastros30d: 0,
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

function getFirstText(row: ViewRow, keys: string[], fallback = "—") {
  for (const key of keys) {
    if (key in row) {
      const value = asText(row[key], "");
      if (value) return value;
    }
  }

  return fallback;
}

function getFirstNumber(row: ViewRow, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      const value = asNumber(row[key]);
      if (value > 0) return value;
    }
  }

  return 0;
}

function sameCity(row: ViewRow, cidadeId?: string) {
  if (!cidadeId) return true;

  if ("cidade_id" in row) {
    return String(row.cidade_id) === cidadeId;
  }

  return true;
}

function toRanking(rows: ViewRow[], cidadeId?: string): RankingItem[] {
  return rows
    .filter((row) => sameCity(row, cidadeId))
    .map((row, index) => ({
      id: getFirstText(row, ["condominio_id", "territorio_id", "id"], String(index)),
      nome: getFirstText(
        row,
        ["condominio_nome", "nome_condominio", "condominio", "nome", "territorio_nome"],
        "Condomínio sem nome",
      ),
      total: getFirstNumber(row, [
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

export default function Condominios() {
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

      const { data, error } = await supabase
        .schema("gp")
        .from("v_ranking_condominios_30d")
        .select("*")
        .eq("cidade_id", cidadeId);

      if (!alive) return;

      if (error) {
        setMetrics({
          ...initialMetrics,
          loading: false,
          error: error.message,
        });
        return;
      }

      const ranking = toRanking((data ?? []) as ViewRow[], cidadeId);

      setMetrics({
        loading: false,
        error: null,
        ranking,
        cadastros30d: ranking.reduce((sum, item) => sum + item.total, 0),
      });
    }

    void loadMetrics();

    return () => {
      alive = false;
    };
  }, [authLoading, cidadeId, isSuperior]);

  const condominiosAtivos = metrics.ranking.length;

  const status = metrics.loading
    ? "Carregando"
    : metrics.error
      ? "Erro"
      : metrics.cadastros30d > 0
        ? "Operando"
        : "Sem produção";

  const statusCards: StatusCard[] = [
    { label: "Condomínios com produção", value: String(condominiosAtivos), tone: "soft" },
    { label: "Cadastros 30 dias", value: String(metrics.cadastros30d), tone: "info" },
    { label: "Melhor produção", value: String(metrics.ranking[0]?.total ?? 0), tone: "ok" },
    { label: "Status", value: status, tone: metrics.error ? "warn" : "soft" },
  ];

  const topRanking = useMemo(() => metrics.ranking.slice(0, 10), [metrics.ranking]);

  if (!cidadeId) {
    return (
      <div className="gp-dash-page">
        <div className="gp-dash-shell">
          <header className="gp-hero">
            <div className="gp-hero__content">
              <div className="gp-hero__eyebrow">GESTÃO TERRITORIAL</div>
              <h1 className="gp-hero__title">Condomínios indisponíveis</h1>
              <p className="gp-hero__subtitle">
                Não foi possível identificar a cidade para carregar a inteligência territorial de condomínios.
              </p>

              <div className="gp-hero__actions">
                <button
                  className="gp-btn gp-btn--primary"
                  type="button"
                  onClick={() => navigate("/territorios")}
                >
                  Voltar
                </button>
              </div>
            </div>
          </header>
        </div>

        <style>{styles}</style>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="gp-page">
        <main className="gp-card">Validando acesso territorial...</main>
        <style>{styles}</style>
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
              <h1 className="gp-hero__title">Cadastro por Condomínios</h1>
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
                  onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=condominio`)}
                >
                  Cadastrar eleitor
                </button>
              </div>
            </div>
          </header>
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
            <div className="gp-hero__eyebrow">GESTÃO TERRITORIAL</div>
            <h1 className="gp-hero__title">Central de Condomínios</h1>
            <p className="gp-hero__subtitle">
              Dashboard condominial oficial do GPV4, conectada à view
              gp.v_ranking_condominios_30d para leitura real de produção territorial dos últimos 30 dias.
            </p>

            <div className="gp-hero__roles">
              <span className="gp-role-pill">CAMADA CONDOMINIAL</span>
              <span className="gp-role-pill">DADOS REAIS</span>
              <span className="gp-role-pill">WRITER ÚNICO</span>
            </div>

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
                onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=condominio`)}
              >
                Cadastrar eleitor
              </button>
            </div>

            {metrics.error ? (
              <div className="gp-alert gp-alert--error">
                Falha ao carregar métricas de condomínios: {metrics.error}
              </div>
            ) : null}
          </div>

          <div className="gp-hero__status-grid">
            {statusCards.map((card) => (
              <div
                key={card.label}
                className={`gp-hero-status-card gp-hero-status-card--${card.tone}`}
              >
                <div className="gp-hero-status-card__label">{card.label}</div>
                <div className="gp-hero-status-card__value">{metrics.loading ? "..." : card.value}</div>
              </div>
            ))}
          </div>
        </header>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Resumo Executivo</h2>
              <p>Leitura condominial oficial com produção real dos últimos 30 dias.</p>
            </div>
          </div>

          <div className="gp-command-grid">
            <div className="gp-command-card">
              <div className="gp-command-card__label">Condomínios com produção</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : condominiosAtivos}</div>
              <div className="gp-command-card__meta">
                Quantidade de condomínios retornados pela view oficial no recorte atual.
              </div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Cadastros 30 dias</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : metrics.cadastros30d}</div>
              <div className="gp-command-card__meta">
                Soma da produção condominial registrada pela view oficial.
              </div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Maior produção</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : metrics.ranking[0]?.total ?? 0}</div>
              <div className="gp-command-card__meta">
                Melhor resultado identificado entre os condomínios no período.
              </div>
            </div>

            <div className="gp-command-card">
              <div className="gp-command-card__label">Status da camada</div>
              <div className="gp-command-card__value">{metrics.loading ? "..." : status}</div>
              <div className="gp-command-card__meta">
                Indicador de operação baseado na existência de produção real.
              </div>
            </div>
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Ranking de Condomínios 30 dias</h2>
              <p>Top condomínios por produção territorial oficial.</p>
            </div>
          </div>

          <div className="gp-panel">
            <div className="gp-ranking-list">
              {metrics.loading ? (
                <div className="gp-empty">Carregando ranking condominial...</div>
              ) : topRanking.length === 0 ? (
                <div className="gp-empty">Nenhuma produção condominial encontrada nos últimos 30 dias.</div>
              ) : (
                topRanking.map((item, index) => (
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
      </div>

      <style>{styles}</style>
    </div>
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
    font-weight: 700;
    font-size: 12px;
  }

  .gp-hero__actions {
    margin-top: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .gp-hero__status-grid {
    position: relative;
    z-index: 1;
    width: 360px;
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
    border-color: rgba(255,92,92,0.22);
    background: rgba(255,92,92,0.06);
  }

  .gp-hero-status-card--soft {
    border-color: rgba(212,175,55,0.22);
    background: rgba(212,175,55,0.06);
  }

  .gp-hero-status-card--info {
    border-color: rgba(95,160,255,0.22);
    background: rgba(95,160,255,0.06);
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

  .gp-alert {
    margin-top: 18px;
    max-width: 900px;
    border-radius: 14px;
    padding: 12px 14px;
    font-size: 13px;
    line-height: 1.5;
    font-weight: 700;
  }

  .gp-alert--error {
    border: 1px solid rgba(255,92,92,0.35);
    background: rgba(255,92,92,0.08);
    color: #ffb4b4;
  }

  .gp-command-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
  }

  .gp-command-card {
    border-radius: 20px;
    padding: 18px;
    background: rgba(255,255,255,0.02);
    border: 1px solid rgba(212,175,55,0.22);
    min-height: 138px;
  }

  .gp-command-card__label {
    color: rgba(212,175,55,0.70);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.2px;
  }

  .gp-command-card__value {
    margin-top: 10px;
    color: rgba(255,255,255,0.96);
    font-size: 34px;
    line-height: 1;
    font-weight: 900;
  }

  .gp-command-card__meta {
    margin-top: 14px;
    color: rgba(255,255,255,0.60);
    font-size: 12px;
    line-height: 1.5;
  }

  .gp-panel {
    border-radius: 24px;
    border: 1px solid rgba(212,175,55,0.18);
    background: rgba(0,0,0,0.22);
    box-shadow: 0 16px 50px rgba(0,0,0,0.24);
    padding: 20px;
  }

  .gp-ranking-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .gp-ranking-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
    border-radius: 14px;
    padding: 12px 14px;
    background: rgba(255,255,255,0.02);
    border: 1px solid rgba(212,175,55,0.12);
  }

  .gp-ranking-row__left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .gp-ranking-pos {
    color: #d4af37;
    font-weight: 900;
    font-size: 12px;
  }

  .gp-ranking-name {
    display: block;
    color: #f5f7fa;
    font-weight: 800;
    font-size: 13px;
  }

  .gp-ranking-value {
    color: #d4af37;
    font-size: 16px;
    font-weight: 900;
    flex-shrink: 0;
  }

  .gp-empty {
    border-radius: 14px;
    border: 1px dashed rgba(212,175,55,0.20);
    background: rgba(255,255,255,0.015);
    color: rgba(255,255,255,0.62);
    padding: 14px;
    font-size: 13px;
    line-height: 1.5;
  }

  @media (max-width: 1280px) {
    .gp-command-grid {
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
    .gp-section,
    .gp-panel {
      padding: 18px;
    }

    .gp-command-grid,
    .gp-hero__status-grid {
      grid-template-columns: 1fr;
    }

    .gp-hero__title {
      font-size: 34px;
    }
  }
`;
