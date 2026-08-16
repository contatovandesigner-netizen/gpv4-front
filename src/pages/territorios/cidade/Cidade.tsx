import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../lib/supabase";

type Tone = "ok" | "warn" | "soft" | "info";
type Row = Record<string, unknown>;

type RoleRow = { role: string; status: string };

type RankingItem = {
  id: string;
  nome: string;
  perfil?: string;
  total: number;
};

type MetricsState = {
  loading: boolean;
  error: string | null;
  operadoresAtivos: number;
  cadastros30d: number;
  improdutivos: number;
  rankingOperadores: RankingItem[];
  bairros: RankingItem[];
  condominios: RankingItem[];
  areasRurais: RankingItem[];
};

const initialState: MetricsState = {
  loading: true,
  error: null,
  operadoresAtivos: 0,
  cadastros30d: 0,
  improdutivos: 0,
  rankingOperadores: [],
  bairros: [],
  condominios: [],
  areasRurais: [],
};

function text(value: unknown, fallback = "—") {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return fallback;
}

function num(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function pickText(row: Row, keys: string[], fallback = "—") {
  for (const key of keys) {
    if (key in row) {
      const value = text(row[key], "");
      if (value) return value;
    }
  }
  return fallback;
}

function pickNumber(row: Row, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      const value = num(row[key]);
      if (value > 0) return value;
    }
  }
  return 0;
}

function sameCity(row: Row, cidadeId?: string) {
  if (!cidadeId) return true;
  if ("cidade_id" in row) return String(row.cidade_id) === cidadeId;
  return true;
}

const totalKeys = [
  "total_30d",
  "cadastros_30d",
  "total_cadastros_30d",
  "total_eleitores_30d",
  "producao_30d",
  "total",
  "qtd",
  "quantidade",
];

function mapOperadores(rows: Row[], cidadeId?: string): RankingItem[] {
  return rows
    .filter((row) => sameCity(row, cidadeId))
    .map((row, index) => ({
      id: pickText(row, ["user_id", "operador_id", "created_by_user_id", "id"], String(index)),
      nome: pickText(row, ["nome", "full_name", "operador_nome", "display_name", "name"], "Operador sem nome"),
      perfil: pickText(row, ["perfil", "role", "cargo", "tipo", "funcao"], "Perfil não informado"),
      total: pickNumber(row, totalKeys),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);
}

function mapTerritorios(rows: Row[], cidadeId: string | undefined, nameKeys: string[]): RankingItem[] {
  return rows
    .filter((row) => sameCity(row, cidadeId))
    .map((row, index) => ({
      id: pickText(row, ["territorio_id", "bairro_id", "condominio_id", "area_rural_id", "id"], String(index)),
      nome: pickText(row, nameKeys, "Território sem nome"),
      total: pickNumber(row, totalKeys),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
}

function StatusCard({ label, value, tone }: { label: string; value: string | number; tone: Tone }) {
  return (
    <div className={`gp-hero-status-card gp-hero-status-card--${tone}`}>
      <div className="gp-hero-status-card__label">{label}</div>
      <div className="gp-hero-status-card__value">{value}</div>
    </div>
  );
}

function MetricCard({ label, value, meta }: { label: string; value: string | number; meta: string }) {
  return (
    <div className="gp-command-card">
      <div className="gp-command-card__label">{label}</div>
      <div className="gp-command-card__value">{value}</div>
      <div className="gp-command-card__meta">{meta}</div>
    </div>
  );
}

function RankingList({ title, items, loading, showPerfil = false }: { title: string; items: RankingItem[]; loading: boolean; showPerfil?: boolean }) {
  return (
    <div className="gp-panel">
      <div className="gp-panel-title">{title}</div>

      <div className="gp-ranking-list">
        {loading ? (
          <div className="gp-empty">Carregando...</div>
        ) : items.length === 0 ? (
          <div className="gp-empty">Sem produção identificada.</div>
        ) : (
          items.map((item, index) => (
            <div className="gp-ranking-row" key={`${title}-${item.id}-${index}`}>
              <div className="gp-ranking-row__left">
                <span className="gp-ranking-pos">{String(index + 1).padStart(2, "0")}</span>
                <span>
                  <span className="gp-ranking-name">{item.nome}</span>
                  {showPerfil ? <span className="gp-ranking-meta">{item.perfil}</span> : null}
                </span>
              </div>
              <strong className="gp-ranking-value">{item.total}</strong>
            </div>
          ))
        )}
      </div>
    </div>
  );
}


const SUPERIOR_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;
function normalizeRole(role: string) {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function hasAnyRole(userRoles: string[], allowedRoles: readonly string[]) {
  const allowed = new Set(allowedRoles.map((role) => normalizeRole(role)));
  return userRoles.map((role) => normalizeRole(role)).some((role) => allowed.has(role));
}

export default function Cidade() {
  const navigate = useNavigate();
  const { cidadeId } = useParams();
  const [metrics, setMetrics] = useState<MetricsState>(initialState);
  const [roles, setRoles] = useState<string[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState<string | null>(null);

  const isSuperior = useMemo(() => hasAnyRole(roles, SUPERIOR_ROLES), [roles]);

  useEffect(() => {
    let active = true;

    async function loadRoles() {
      setRolesLoading(true);
      setRolesError(null);

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

      if (!active) return;

      if (sessionError) {
        setRoles([]);
        setRolesError(sessionError.message);
        setRolesLoading(false);
        return;
      }

      const userId = sessionData.session?.user?.id;

      if (!userId) {
        setRoles([]);
        setRolesError("Sessão inválida. Faça login novamente.");
        setRolesLoading(false);
        return;
      }

      const { data, error } = await supabase
        .schema("gp")
        .from("role_assignments")
        .select("role,status")
        .eq("user_id", userId)
        .eq("status", "ACTIVE");

      if (!active) return;

      if (error) {
        setRoles([]);
        setRolesError(error.message);
        setRolesLoading(false);
        return;
      }

      const activeRoles = ((data as RoleRow[]) ?? [])
        .filter((row) => row.status === "ACTIVE")
        .map((row) => normalizeRole(row.role));

      setRoles(activeRoles);
      setRolesLoading(false);
    }

    void loadRoles();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadMetrics() {
      if (!cidadeId) return;

      if (!isSuperior) {
        setMetrics({ ...initialState, loading: false });
        return;
      }

      setMetrics((current) => ({ ...current, loading: true, error: null }));

      const [operacionais, producao, improdutivos, bairros, condominios, areasRurais] = await Promise.all([
        supabase.schema("gp").from("v_operacionais_ativos").select("*"),
        supabase.schema("gp").from("v_ranking_producao_30d_oficial").select("*"),
        supabase.schema("gp").from("v_intel_rastreamento_improdutivos_oficial").select("*"),
        supabase.schema("gp").from("v_ranking_bairros_30d").select("*"),
        supabase.schema("gp").from("v_ranking_condominios_30d").select("*"),
        supabase.schema("gp").from("v_ranking_areas_rurais_30d").select("*"),
      ]);

      if (!active) return;

      const error =
        operacionais.error ||
        producao.error ||
        improdutivos.error ||
        bairros.error ||
        condominios.error ||
        areasRurais.error;

      if (error) {
        setMetrics({ ...initialState, loading: false, error: error.message });
        return;
      }

      const operacionaisRows = ((operacionais.data ?? []) as Row[]).filter((row) => sameCity(row, cidadeId));
      const producaoRows = ((producao.data ?? []) as Row[]).filter((row) => sameCity(row, cidadeId));
      const improdutivosRows = ((improdutivos.data ?? []) as Row[]).filter((row) => sameCity(row, cidadeId));

      const rankingOperadores = mapOperadores(producaoRows, cidadeId);
      const rankingBairros = mapTerritorios((bairros.data ?? []) as Row[], cidadeId, ["bairro_nome", "nome_bairro", "bairro", "nome", "territorio_nome"]);
      const rankingCondominios = mapTerritorios((condominios.data ?? []) as Row[], cidadeId, ["condominio_nome", "nome_condominio", "condominio", "nome", "territorio_nome"]);
      const rankingAreasRurais = mapTerritorios((areasRurais.data ?? []) as Row[], cidadeId, ["area_rural_nome", "nome_area_rural", "area_rural", "nome", "territorio_nome"]);

      setMetrics({
        loading: false,
        error: null,
        operadoresAtivos: operacionaisRows.length,
        cadastros30d: rankingOperadores.reduce((sum, item) => sum + item.total, 0),
        improdutivos: improdutivosRows.length,
        rankingOperadores,
        bairros: rankingBairros,
        condominios: rankingCondominios,
        areasRurais: rankingAreasRurais,
      });
    }

    void loadMetrics();

    return () => {
      active = false;
    };
  }, [cidadeId, isSuperior]);

  const territoriosComProducao = useMemo(
    () => metrics.bairros.length + metrics.condominios.length + metrics.areasRurais.length,
    [metrics.bairros.length, metrics.condominios.length, metrics.areasRurais.length],
  );

  const statusTerritorial = metrics.loading
    ? "Carregando"
    : metrics.error
      ? "Erro"
      : metrics.cadastros30d > 0
        ? "Operando"
        : "Sem produção";

  const perfilOperacionalLabel = roles.length > 0 ? roles.join(" / ") : "Sem role ativa";

  if (!cidadeId) {
    return (
      <div className="gp-dash-page">
        <div className="gp-dash-shell">
          <header className="gp-hero">
            <div className="gp-hero__content">
              <div className="gp-hero__eyebrow">GESTÃO TERRITORIAL</div>
              <h1 className="gp-hero__title">Cidade inválida</h1>
              <p className="gp-hero__subtitle">Não foi possível identificar a cidade para continuar a operação territorial.</p>
              <div className="gp-hero__actions">
                <button className="gp-btn gp-btn--primary" type="button" onClick={() => navigate("/dashboard")}>Voltar</button>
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
            <h1 className="gp-hero__title">{isSuperior ? "Central Territorial da Cidade" : "Cadastros Territoriais"}</h1>
            <p className="gp-hero__subtitle">
              {isSuperior
                ? "Dashboard consolidada da cidade, alimentada pelas views oficiais do backend GPV4. A leitura macro reúne operadores ativos, produção dos últimos 30 dias, improdutivos, ranking operacional e rankings territoriais por bairro, condomínio e área rural."
                : "Área operacional exclusiva para cadastro de eleitores por camada territorial. Usuários operacionais acessam somente Bairros, Condomínios e Áreas Rurais, sem métricas executivas ou rankings de gestão."}
            </p>

            <div className="gp-hero__roles">
              <span className="gp-role-pill">MÓDULO OFICIAL GPV4</span>
              <span className="gp-role-pill">{isSuperior ? "GESTÃO E INTELIGÊNCIA" : "CADASTRO OPERACIONAL"}</span>
              <span className="gp-role-pill">{rolesLoading ? "VALIDANDO PERFIL" : perfilOperacionalLabel}</span>
            </div>

            <div className="gp-hero__meta">
              <span>Camadas: <b>Bairros · Condomínios · Áreas Rurais</b></span>
              {isSuperior ? <span>Fonte: <b>views oficiais gp</b></span> : null}
              {isSuperior ? <span>Recorte: <b>30 dias</b></span> : null}
            </div>

            <div className="gp-hero__actions">
              {isSuperior ? (
                <button className="gp-btn gp-btn--primary" type="button" onClick={() => navigate("/dashboard")}>Voltar ao Dashboard</button>
              ) : (
                <button className="gp-btn gp-btn--primary" type="button" onClick={() => navigate("/agenda")}>Voltar à Agenda</button>
              )}
            </div>

            {rolesError ? <div className="gp-alert gp-alert--error">Falha ao validar perfil territorial: {rolesError}</div> : null}
            {metrics.error && isSuperior ? <div className="gp-alert gp-alert--error">Falha ao carregar métricas territoriais: {metrics.error}</div> : null}
          </div>

          {isSuperior ? (
            <div className="gp-hero__status-grid">
              <StatusCard label="Operadores ativos" value={metrics.loading ? "..." : metrics.operadoresAtivos} tone="soft" />
              <StatusCard label="Cadastros 30 dias" value={metrics.loading ? "..." : metrics.cadastros30d} tone="info" />
              <StatusCard label="Improdutivos" value={metrics.loading ? "..." : metrics.improdutivos} tone={metrics.improdutivos > 0 ? "warn" : "ok"} />
              <StatusCard label="Status territorial" value={statusTerritorial} tone={metrics.error ? "warn" : "soft"} />
            </div>
          ) : null}
        </header>

        {isSuperior ? (
          <section className="gp-section gp-section--command">
          <div className="gp-section__head">
            <div>
              <h2>Resumo Executivo Territorial</h2>
              <p>Leitura macro consolidada da cidade com base nas views oficiais aprovadas.</p>
            </div>
          </div>

          <div className="gp-attention-grid">
            <MetricCard label="Bairros com produção" value={metrics.loading ? "..." : metrics.bairros.length} meta="Fonte: gp.v_ranking_bairros_30d." />
            <MetricCard label="Condomínios com produção" value={metrics.loading ? "..." : metrics.condominios.length} meta="Fonte: gp.v_ranking_condominios_30d." />
            <MetricCard label="Áreas rurais com produção" value={metrics.loading ? "..." : metrics.areasRurais.length} meta="Fonte: gp.v_ranking_areas_rurais_30d." />
            <MetricCard label="Territórios com produção" value={metrics.loading ? "..." : territoriosComProducao} meta="Soma das camadas territoriais oficiais." />
          </div>
        </section>
        ) : null}

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Camadas Operacionais</h2>
              <p>{isSuperior ? "Acesso às camadas de cadastro territorial." : "Escolha a origem territorial para cadastrar eleitores em campo."}</p>
            </div>
          </div>

          <div className="gp-shortcuts-grid">
            <button className="gp-shortcut gp-shortcut--destaque" type="button" onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=bairro`)}>
              <span className="gp-shortcut__tag">Campo urbano</span>
              <span className="gp-shortcut__title">Bairros</span>
              <span className="gp-shortcut__desc">Cadastro de eleitores vinculados a bairros.</span>
            </button>

            <button className="gp-shortcut" type="button" onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=condominio`)}>
              <span className="gp-shortcut__tag">Campo segmentado</span>
              <span className="gp-shortcut__title">Condomínios</span>
              <span className="gp-shortcut__desc">Cadastro de eleitores vinculados a condomínios.</span>
            </button>

            <button className="gp-shortcut" type="button" onClick={() => navigate(`/eleitores/novo?cidade_id=${cidadeId}&origem=area_rural`)}>
              <span className="gp-shortcut__tag">Campo rural</span>
              <span className="gp-shortcut__title">Áreas Rurais</span>
              <span className="gp-shortcut__desc">Cadastro de eleitores vinculados a áreas rurais.</span>
            </button>
          </div>
        </section>

        {isSuperior ? (
          <>
            <section className="gp-section">
              <div className="gp-section__head">
                <div>
                  <h2>Inteligência Territorial</h2>
              <p>Indicadores oficiais de operação, produtividade e alerta territorial.</p>
            </div>
          </div>

          <div className="gp-command-grid">
            <MetricCard label="Operadores ativos" value={metrics.loading ? "..." : metrics.operadoresAtivos} meta="Fonte soberana: gp.v_operacionais_ativos." />
            <MetricCard label="Produção 30 dias" value={metrics.loading ? "..." : metrics.cadastros30d} meta="Fonte oficial: gp.v_ranking_producao_30d_oficial." />
            <MetricCard label="Improdutivos" value={metrics.loading ? "..." : metrics.improdutivos} meta="Fonte oficial: gp.v_intel_rastreamento_improdutivos_oficial." />
            <MetricCard label="Territórios com produção" value={metrics.loading ? "..." : territoriosComProducao} meta="Soma dos rankings territoriais oficiais por camada." />
          </div>
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Ranking Operacional 30 dias</h2>
              <p>Top operadores por produção oficial com nome, perfil e total produzido.</p>
            </div>
          </div>

          <RankingList title="Operadores" items={metrics.rankingOperadores} loading={metrics.loading} showPerfil />
        </section>

        <section className="gp-section">
          <div className="gp-section__head">
            <div>
              <h2>Rankings Territoriais 30 dias</h2>
              <p>Leitura resumida das camadas territoriais com produção identificada.</p>
            </div>
          </div>

          <div className="gp-territory-grid">
            <RankingList title="Bairros" items={metrics.bairros} loading={metrics.loading} />
            <RankingList title="Condomínios" items={metrics.condominios} loading={metrics.loading} />
            <RankingList title="Áreas Rurais" items={metrics.areasRurais} loading={metrics.loading} />
          </div>
        </section>
          </>
        ) : null}
      </div>
      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .gp-dash-page { min-height: 100vh; background: radial-gradient(circle at top center, rgba(212,175,55,0.12), transparent 28%), linear-gradient(180deg, #0b1f2a 0%, #081821 100%); color: rgba(255,255,255,0.92); padding: 26px; }
  .gp-dash-shell { max-width: 1480px; margin: 0 auto; }
  .gp-hero { position: relative; overflow: hidden; display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; padding: 28px; border-radius: 26px; border: 1px solid rgba(212,175,55,0.26); background: linear-gradient(135deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01)), rgba(0,0,0,0.28); box-shadow: 0 24px 80px rgba(0,0,0,0.42); margin-bottom: 20px; }
  .gp-hero::before { content: ""; position: absolute; inset: auto -80px -120px auto; width: 320px; height: 320px; border-radius: 999px; background: radial-gradient(circle, rgba(212,175,55,0.14), transparent 68%); pointer-events: none; }
  .gp-hero__content { position: relative; z-index: 1; flex: 1; min-width: 280px; }
  .gp-hero__eyebrow { color: rgba(212,175,55,0.72); font-size: 12px; font-weight: 800; letter-spacing: 1.6px; }
  .gp-hero__title { margin: 8px 0 0; font-size: 42px; line-height: 1.05; font-weight: 900; color: #d4af37; }
  .gp-hero__subtitle { margin: 12px 0 0; max-width: 900px; color: rgba(212,175,55,0.82); font-size: 15px; line-height: 1.65; }
  .gp-hero__roles { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
  .gp-role-pill { display: inline-flex; align-items: center; justify-content: center; min-height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(212,175,55,0.34); background: rgba(212,175,55,0.08); color: #f4e5a6; font-weight: 700; font-size: 12px; }
  .gp-hero__meta { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 16px; color: rgba(255,255,255,0.82); font-size: 13px; }
  .gp-hero__actions { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 10px; }
  .gp-hero__status-grid { position: relative; z-index: 1; width: 360px; max-width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; flex-shrink: 0; }
  .gp-hero-status-card { border-radius: 16px; padding: 14px; border: 1px solid rgba(212,175,55,0.16); background: rgba(255,255,255,0.02); min-height: 92px; }
  .gp-hero-status-card__label { color: rgba(255,255,255,0.60); font-size: 12px; font-weight: 700; }
  .gp-hero-status-card__value { margin-top: 10px; color: rgba(255,255,255,0.96); font-size: 18px; line-height: 1.25; font-weight: 900; }
  .gp-hero-status-card--ok { border-color: rgba(54,179,126,0.22); background: rgba(54,179,126,0.06); }
  .gp-hero-status-card--warn { border-color: rgba(255,92,92,0.22); background: rgba(255,92,92,0.06); }
  .gp-hero-status-card--soft { border-color: rgba(212,175,55,0.22); background: rgba(212,175,55,0.06); }
  .gp-hero-status-card--info { border-color: rgba(95,160,255,0.22); background: rgba(95,160,255,0.06); }
  .gp-section { margin-bottom: 20px; border-radius: 24px; border: 1px solid rgba(212,175,55,0.18); background: rgba(0,0,0,0.22); box-shadow: 0 16px 50px rgba(0,0,0,0.26); padding: 22px; }
  .gp-section--command { border-color: rgba(212,175,55,0.28); background: linear-gradient(180deg, rgba(212,175,55,0.06), rgba(255,255,255,0.02)), rgba(0,0,0,0.22); }
  .gp-section__head { display: flex; justify-content: space-between; gap: 16px; align-items: end; flex-wrap: wrap; margin-bottom: 16px; }
  .gp-section__head h2 { margin: 0; font-size: 24px; font-weight: 900; color: #f4e5a6; }
  .gp-section__head p { margin: 4px 0 0; color: rgba(212,175,55,0.72); font-size: 13px; }
  .gp-btn { min-height: 46px; padding: 0 16px; border-radius: 12px; font-weight: 800; font-size: 13px; letter-spacing: 0.2px; cursor: pointer; transition: 0.18s ease; }
  .gp-btn--primary { border: 1px solid rgba(212,175,55,0.85); background: transparent; color: #d4af37; box-shadow: inset 0 0 0 1px rgba(212,175,55,0.12); }
  .gp-btn--primary:hover { background: #d4af37; color: #081821; }
  .gp-alert { margin-top: 18px; max-width: 900px; border-radius: 14px; padding: 12px 14px; font-size: 13px; line-height: 1.5; font-weight: 700; }
  .gp-alert--error { border: 1px solid rgba(255,92,92,0.35); background: rgba(255,92,92,0.08); color: #ffb4b4; }
  .gp-command-grid, .gp-attention-grid, .gp-shortcuts-grid, .gp-territory-grid { display: grid; gap: 14px; }
  .gp-command-grid, .gp-attention-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .gp-shortcuts-grid, .gp-territory-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .gp-command-card, .gp-shortcut { border-radius: 20px; padding: 18px; background: rgba(255,255,255,0.02); }
  .gp-command-card { border: 1px solid rgba(212,175,55,0.22); min-height: 138px; }
  .gp-command-card__label { color: rgba(212,175,55,0.70); font-size: 12px; font-weight: 700; letter-spacing: 0.2px; }
  .gp-command-card__value { margin-top: 10px; color: rgba(255,255,255,0.96); font-size: 34px; line-height: 1; font-weight: 900; }
  .gp-command-card__meta { margin-top: 14px; color: rgba(255,255,255,0.60); font-size: 12px; line-height: 1.5; }
  .gp-shortcut { text-align: left; border: 1px solid rgba(212,175,55,0.18); cursor: pointer; transition: 0.18s ease; min-height: 128px; position: relative; width: 100%; }
  .gp-shortcut:hover { transform: translateY(-1px); border-color: rgba(212,175,55,0.42); background: rgba(212,175,55,0.06); }
  .gp-shortcut--destaque { border-color: rgba(212,175,55,0.34); background: linear-gradient(180deg, rgba(212,175,55,0.07), rgba(255,255,255,0.02)); }
  .gp-shortcut__tag { display: inline-flex; align-items: center; justify-content: center; min-height: 24px; padding: 0 10px; border-radius: 999px; border: 1px solid rgba(212,175,55,0.34); color: #f4e5a6; font-size: 10px; font-weight: 900; letter-spacing: 0.4px; margin-bottom: 12px; }
  .gp-shortcut__title { display: block; color: #f5f7fa; font-size: 17px; font-weight: 900; }
  .gp-shortcut__desc { display: block; margin-top: 10px; color: rgba(212,175,55,0.72); font-size: 12px; line-height: 1.55; }
  .gp-panel { border-radius: 24px; border: 1px solid rgba(212,175,55,0.18); background: rgba(0,0,0,0.22); box-shadow: 0 16px 50px rgba(0,0,0,0.24); padding: 20px; }
  .gp-panel-title { color: #f4e5a6; font-size: 15px; font-weight: 900; margin-bottom: 14px; }
  .gp-ranking-list { display: flex; flex-direction: column; gap: 10px; }
  .gp-ranking-row { display: flex; justify-content: space-between; gap: 12px; align-items: center; border-radius: 14px; padding: 12px 14px; background: rgba(255,255,255,0.02); border: 1px solid rgba(212,175,55,0.12); }
  .gp-ranking-row__left { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .gp-ranking-pos { color: #d4af37; font-weight: 900; font-size: 12px; }
  .gp-ranking-name { display: block; color: #f5f7fa; font-weight: 800; font-size: 13px; }
  .gp-ranking-meta { display: block; margin-top: 3px; color: rgba(255,255,255,0.56); font-size: 11px; font-weight: 700; }
  .gp-ranking-value { color: #d4af37; font-size: 16px; font-weight: 900; flex-shrink: 0; }
  .gp-empty { border-radius: 14px; border: 1px dashed rgba(212,175,55,0.20); background: rgba(255,255,255,0.015); color: rgba(255,255,255,0.62); padding: 14px; font-size: 13px; line-height: 1.5; }
  @media (max-width: 1280px) { .gp-command-grid, .gp-attention-grid, .gp-shortcuts-grid, .gp-territory-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 980px) { .gp-hero { flex-direction: column; } .gp-hero__status-grid { width: 100%; } }
  @media (max-width: 720px) { .gp-dash-page { padding: 16px; } .gp-hero, .gp-section, .gp-panel { padding: 18px; } .gp-command-grid, .gp-attention-grid, .gp-shortcuts-grid, .gp-territory-grid, .gp-hero__status-grid { grid-template-columns: 1fr; } .gp-hero__title { font-size: 34px; } }
`;
