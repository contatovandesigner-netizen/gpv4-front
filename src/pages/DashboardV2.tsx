import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type JsonMap = Record<string, unknown>;
type Tone = "ok" | "warn" | "danger" | "neutral";

type ModuleSummary = {
  modulo: string;
  contextos_total: number;
  avaliaveis: number;
  em_carencia: number;
  sem_oportunidade: number;
  sem_dado: number;
  semaforos: { verde: number; amarelo: number; vermelho: number };
};

type Priority = {
  nucleo: string;
  cidade: string;
  tipo_territorial: string;
  semaforo: string;
  motivo: string;
  membros_ativos: number;
  cadastros_feitos: number;
  metas_atrasadas: number;
};

type DashboardContract = {
  diagnostico_executivo: { status: string; motivo: string; regra: string };
  panorama_estrutura: JsonMap;
  prioridades: Priority[];
  inteligencia_modular: ModuleSummary[];
  inteligencia_territorial: JsonMap;
  evolucao_registros: JsonMap[];
  calculado_em: string;
  contrato_versao: string;
};

const moduleRoutes: Record<string, string> = {
  AGENDA: "/agenda",
  AGENDA_PUBLICA: "/agenda",
  COMUNICADOS: "/comunicados",
  GOVERNANCA: "/governance",
  METAS: "/metas",
  TERRITORIO: "/territorios",
  NUCLEOS_BASE: "/base-estrategica/nucleos",
  INDICACOES: "/indicacoes",
};

const moduleLabels: Record<string, string> = {
  AGENDA: "Agenda",
  AGENDA_PUBLICA: "Agenda Pública",
  COMUNICADOS: "Comunicados",
  GOVERNANCA: "Governança",
  METAS: "Metas e Objetivos",
  TERRITORIO: "Território",
  NUCLEOS_BASE: "Núcleos de Base",
  INDICACOES: "Indicações",
};

function object(value: unknown): JsonMap {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonMap) : {};
}

function number(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function format(value: unknown) {
  return number(value).toLocaleString("pt-BR");
}

function statusTone(status: string): Tone {
  const normalized = status.toUpperCase();
  if (normalized === "CRITICO" || normalized === "VERMELHO") return "danger";
  if (normalized === "ATENCAO" || normalized === "AMARELO") return "warn";
  if (normalized === "SEM_ALERTA_REGISTRADO" || normalized === "VERDE") return "ok";
  return "neutral";
}

function dateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Não informado" : date.toLocaleString("pt-BR");
}

export default function DashboardV2() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardContract | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) {
        navigate("/login", { replace: true });
        return;
      }
      const { data: result, error: rpcError } = await supabase.schema("gp").rpc("rpc_dashboard_executivo_v2");
      if (rpcError) throw rpcError;
      setData(result as DashboardContract);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a Dashboard executiva.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const panorama = object(data?.panorama_estrutura);
  const publicos = object(panorama.cadastros_publicos);
  const interna = object(panorama.estrutura_interna);
  const eleitores = object(panorama.eleitores);
  const nucleos = object(panorama.nucleos_base);
  const territorio = object(data?.inteligencia_territorial);
  const semaforosTerritorio = object(territorio.semaforos);
  const diagnosticTone = statusTone(data?.diagnostico_executivo.status ?? "SEM_EVIDENCIA");

  const panoramaCards = useMemo(() => [
    ["Colaboradores públicos", publicos.colaboradores],
    ["Apoiadores públicos", publicos.apoiadores],
    ["Roles ativas", interna.roles_ativas],
    ["Roles inativas", interna.roles_inativas],
    ["Eleitores cadastrados", eleitores.total],
    ["Núcleos ativos", nucleos.ativos],
    ["Cadastros em campo", territorio.cadastros_feitos],
    ["Metas atrasadas", territorio.metas_atrasadas],
  ], [data]);

  if (loading) return <main className="d2-page"><div className="d2-loading">Carregando a verdade registrada no banco…</div><style>{css}</style></main>;

  return (
    <main className="d2-page">
      <div className="d2-shell">
        <header className="d2-hero">
          <div>
            <span className="d2-eyebrow">CENTRAL EXECUTIVA GPV4</span>
            <h1>Cockpit Executivo</h1>
            <p>Leitura consolidada para decisão superior. Toda inteligência exibida nesta página é devolvida pelo banco.</p>
          </div>
          <button className="d2-button" onClick={load}>Atualizar</button>
        </header>

        {error ? <section className="d2-error"><b>Dashboard indisponível.</b><span>{error}</span></section> : null}

        {data ? <>
          <section className={`d2-diagnostic d2-${diagnosticTone}`}>
            <div>
              <span>DIAGNÓSTICO EXECUTIVO</span>
              <h2>{data.diagnostico_executivo.status.replaceAll("_", " ")}</h2>
              <p>{data.diagnostico_executivo.motivo}</p>
            </div>
            <small>Calculado pelo banco em {dateTime(data.calculado_em)}</small>
          </section>

          <section className="d2-section">
            <div className="d2-head"><div><h2>Panorama da Estrutura</h2><p>Contagens independentes. Uma mesma pessoa pode possuir mais de um vínculo.</p></div><button className="d2-link" onClick={() => navigate("/base-estrategica")}>Abrir Base Estratégica</button></div>
            <div className="d2-metrics">{panoramaCards.map(([label, value]) => <article className="d2-metric" key={String(label)}><span>{String(label)}</span><strong>{format(value)}</strong></article>)}</div>
          </section>

          <section className="d2-section">
            <div className="d2-head"><div><h2>Prioridades para Decisão</h2><p>Somente ocorrências priorizadas pelo banco.</p></div></div>
            {data.prioridades.length === 0 ? <div className="d2-empty">Nenhuma prioridade registrada no momento.</div> : <div className="d2-priorities">{data.prioridades.map((item, index) => <article className={`d2-priority d2-${statusTone(item.semaforo)}`} key={`${item.nucleo}-${index}`}><div><b>{item.nucleo}</b><span>{item.cidade} · {item.tipo_territorial}</span><p>{item.motivo || "Sem motivo registrado."}</p></div><div className="d2-priority-values"><span>{item.membros_ativos} membros</span><span>{item.cadastros_feitos} cadastros</span><span>{item.metas_atrasadas} metas atrasadas</span></div></article>)}</div>}
          </section>

          <section className="d2-section">
            <div className="d2-head"><div><h2>Inteligência de Cada Módulo</h2><p>Cada módulo preserva sua própria regra e sua própria realidade.</p></div></div>
            {data.inteligencia_modular.length === 0 ? <div className="d2-empty">Ainda não existem resultados modulares registrados.</div> : <div className="d2-modules">{data.inteligencia_modular.map((item) => <button className="d2-module" key={item.modulo} onClick={() => navigate(moduleRoutes[item.modulo] ?? "/base-estrategica")}><h3>{moduleLabels[item.modulo] ?? item.modulo.replaceAll("_", " ")}</h3><div className="d2-module-grid"><span>Avaliáveis <b>{item.avaliaveis}</b></span><span>Em carência <b>{item.em_carencia}</b></span><span>Sem oportunidade <b>{item.sem_oportunidade}</b></span><span>Sem dado <b>{item.sem_dado}</b></span></div><div className="d2-lights"><i className="green">{item.semaforos.verde}</i><i className="yellow">{item.semaforos.amarelo}</i><i className="red">{item.semaforos.vermelho}</i></div></button>)}</div>}
          </section>

          <section className="d2-section">
            <div className="d2-head"><div><h2>Inteligência Territorial Consolidada</h2><p>Resultados comprovados dos núcleos e trabalhos em campo.</p></div><button className="d2-link" onClick={() => navigate("/base-estrategica/nucleos")}>Ver Núcleos</button></div>
            <div className="d2-metrics d2-metrics-six"><article className="d2-metric"><span>Núcleos avaliados</span><strong>{format(territorio.nucleos_avaliados)}</strong></article><article className="d2-metric"><span>Membros ativos</span><strong>{format(territorio.membros_ativos)}</strong></article><article className="d2-metric"><span>Cadastros realizados</span><strong>{format(territorio.cadastros_feitos)}</strong></article><article className="d2-metric"><span>Atividades concluídas</span><strong>{format(territorio.atividades_concluidas)}</strong></article><article className="d2-metric"><span>Metas concluídas</span><strong>{format(territorio.metas_concluidas)}</strong></article><article className="d2-metric"><span>Metas atrasadas</span><strong>{format(territorio.metas_atrasadas)}</strong></article></div>
            <div className="d2-territory-lights"><span className="green">Verdes: {format(semaforosTerritorio.verde)}</span><span className="yellow">Amarelos: {format(semaforosTerritorio.amarelo)}</span><span className="red">Vermelhos: {format(semaforosTerritorio.vermelho)}</span><span className="gray">Sem evidência: {format(semaforosTerritorio.cinza)}</span></div>
          </section>
        </> : null}
      </div>
      <style>{css}</style>
    </main>
  );
}

const css = `
.d2-page{min-height:100vh;background:radial-gradient(circle at top,#113425 0,#061710 38%,#03110c 100%);color:#f6f2e7;padding:28px;font-family:Inter,system-ui,sans-serif}.d2-shell{max-width:1440px;margin:auto}.d2-hero,.d2-section,.d2-diagnostic{border:1px solid rgba(221,166,28,.3);background:rgba(2,20,14,.88);border-radius:24px;padding:28px;margin-bottom:20px}.d2-hero,.d2-head,.d2-diagnostic{display:flex;align-items:flex-start;justify-content:space-between;gap:24px}.d2-eyebrow,.d2-diagnostic>div>span{color:#e1a91f;font-size:12px;font-weight:900;letter-spacing:.14em}.d2-hero h1{color:#efb223;font-size:42px;margin:12px 0}.d2-hero p,.d2-head p,.d2-diagnostic p{color:#c6b67f;margin:0;line-height:1.55}.d2-button,.d2-link{background:#dfa91e;color:#07130e;border:0;border-radius:14px;padding:13px 18px;font-weight:900;cursor:pointer}.d2-link{background:transparent;color:#efb223;border:1px solid rgba(225,169,31,.55)}.d2-diagnostic h2{font-size:30px;margin:8px 0;text-transform:uppercase}.d2-diagnostic small{color:#aa9f7d}.d2-ok{border-color:#267646}.d2-warn{border-color:#b88918}.d2-danger{border-color:#a93434}.d2-neutral{border-color:#58635e}.d2-head h2{color:#f0bd3c;font-size:27px;margin:0 0 6px}.d2-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:22px}.d2-metrics-six{grid-template-columns:repeat(6,1fr)}.d2-metric{border:1px solid rgba(225,169,31,.19);background:#061b14;border-radius:18px;padding:20px}.d2-metric span{display:block;color:#d7bd70;font-size:13px}.d2-metric strong{display:block;color:#ffd25d;font-size:31px;margin-top:10px}.d2-empty{margin-top:20px;padding:20px;border-radius:16px;background:#10231a;color:#d4c79e}.d2-priorities{display:grid;gap:12px;margin-top:20px}.d2-priority{display:flex;justify-content:space-between;gap:18px;border:1px solid #4c5651;border-radius:16px;padding:18px;background:#071c15}.d2-priority b,.d2-priority span{display:block}.d2-priority p{color:#c7b77d;margin:8px 0 0}.d2-priority-values{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.d2-priority-values span{padding:8px 10px;border-radius:12px;background:#10251b;color:#efc958}.d2-modules{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:20px}.d2-module{text-align:left;border:1px solid rgba(225,169,31,.24);border-radius:18px;background:#061b14;color:#f5edd5;padding:20px;cursor:pointer}.d2-module h3{color:#f1bc37;margin:0 0 16px}.d2-module-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.d2-module-grid span{background:#0c261b;border-radius:10px;padding:9px;font-size:12px}.d2-module-grid b{float:right;color:#ffcf53}.d2-lights,.d2-territory-lights{display:flex;gap:10px;flex-wrap:wrap;margin-top:15px}.d2-lights i,.d2-territory-lights span{font-style:normal;border-radius:999px;padding:7px 10px;font-size:12px}.green{background:#143c24;color:#8ee29d}.yellow{background:#40310d;color:#ffd45b}.red{background:#411a1a;color:#ff9696}.gray{background:#28312d;color:#c2cac6}.d2-error,.d2-loading{max-width:900px;margin:80px auto;padding:24px;border:1px solid #a93434;border-radius:18px;background:#291515;display:grid;gap:8px}@media(max-width:1000px){.d2-metrics,.d2-metrics-six,.d2-modules{grid-template-columns:repeat(2,1fr)}}@media(max-width:650px){.d2-page{padding:14px}.d2-hero,.d2-head,.d2-diagnostic,.d2-priority{display:block}.d2-button,.d2-link{margin-top:16px}.d2-metrics,.d2-metrics-six,.d2-modules{grid-template-columns:1fr}.d2-hero h1{font-size:34px}}
`;
