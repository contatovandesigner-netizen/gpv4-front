import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { sanitizePhone } from "../../utils/sanitizePhone";

/* ======================================================
   TIPOS
====================================================== */

type Origem = "bairro" | "condominio" | "area_rural";
type InsertEleitor = {
  full_name: string;
  phone: string;
  cidade_id: string;
  bairro_id?: string | null;
  condominio_id?: string | null;
  area_rural_id?: string | null;
  rua?: string | null;
  unidade?: string | null;
  qd?: string | null;
  conjunto?: string | null;
  lote?: string | null;
  bloco?: string | null;
  ponto_referencia?: string | null;
  propriedade_nome?: string | null;
  estrada_referencia?: string | null;
  km_referencia?: string | null;
  origem: Origem;
  bairro_nome?: string | null;
  condominio_nome?: string | null;
  area_rural_nome?: string | null;
};

type BairroRow = {
  id: string;
  nome: string;
  cidade_id?: string | null;
  status?: string | null;
};

type CondominioRow = {
  id: string;
  nome: string;
  cidade_id?: string | null;
  bairro_id?: string | null;
  status?: string | null;
};

type AreaRuralRow = {
  id: string;
  nome: string;
  cidade_id?: string | null;
  status?: string | null;
};

/* ======================================================
   HELPERS
====================================================== */

function normText(v: string): string {
  return (v || "").trim().replace(/\s+/g, " ");
}

function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

/** Normaliza origem vindas por query: origem/source */
function parseOrigem(raw: string): Origem {
  const v = (raw || "").toLowerCase().trim();

  if (v === "condominio") return "condominio";

  if (v === "area_rural" || v === "arearural" || v === "area-rural" || v === "rural") {
    return "area_rural";
  }

  return "bairro";
}

/* ======================================================
   COMPONENTE
====================================================== */

export default function EleitorNovo() {
  const nav = useNavigate();
  const params = useParams();
  const [sp] = useSearchParams();

  /* ======================================================
     CONTEXTO DA ROTA
  ====================================================== */

  const cidade_id: string = useMemo(() => {
    return sp.get("cidade_id") || (params as any)?.cidadeId || "";
  }, [sp, params]);

  const origem: Origem = useMemo(() => {
    const raw = sp.get("origem") || sp.get("source") || "";
    return parseOrigem(raw);
  }, [sp]);

  /* ======================================================
     LISTAS TERRITORIAIS
  ====================================================== */

  const [bairros, setBairros] = useState<BairroRow[]>([]);
  const [condominios, setCondominios] = useState<CondominioRow[]>([]);
  const [areasRurais, setAreasRurais] = useState<AreaRuralRow[]>([]);
  const [loadingTerritorios, setLoadingTerritorios] = useState<boolean>(false);

  /* ======================================================
     CAMPOS DO ELEITOR
  ====================================================== */

  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");

  /* ======================================================
     BAIRRO
  ====================================================== */

  const [bairroIdSelecionado, setBairroIdSelecionado] = useState<string>("");
  const [novoBairroAtivo, setNovoBairroAtivo] = useState<boolean>(false);
  const [bairroNome, setBairroNome] = useState<string>("");

  const [qd, setQd] = useState<string>("");
  const [conjunto, setConjunto] = useState<string>("");
  const [lote, setLote] = useState<string>("");
  const [ruaBairro, setRuaBairro] = useState<string>("");
  const [unidadeBairro, setUnidadeBairro] = useState<string>("");
  const [refBairro, setRefBairro] = useState<string>("");

  /* ======================================================
     CONDOMÍNIO
  ====================================================== */

  const [condominioIdSelecionado, setCondominioIdSelecionado] = useState<string>("");
  const [novoCondominioAtivo, setNovoCondominioAtivo] = useState<boolean>(false);
  const [condominioNome, setCondominioNome] = useState<string>("");

  const [bloco, setBloco] = useState<string>("");
  const [unidadeApto, setUnidadeApto] = useState<string>("");
  const [ruaCondominio, setRuaCondominio] = useState<string>("");
  const [quadraLoteCond, setQuadraLoteCond] = useState<string>("");
  const [refCondominio, setRefCondominio] = useState<string>("");

  /* ======================================================
     ÁREA RURAL
  ====================================================== */

  const [areaRuralIdSelecionada, setAreaRuralIdSelecionada] = useState<string>("");
  const [novaAreaRuralAtiva, setNovaAreaRuralAtiva] = useState<boolean>(false);

  // Entidade territorial correta: gp_area_rural.nome
  const [areaRuralNome, setAreaRuralNome] = useState<string>("");

  // Ficha operacional do eleitor/propriedade
  const [propriedadeNome, setPropriedadeNome] = useState<string>("");
  const [estradaRef, setEstradaRef] = useState<string>("");
  const [refPrincipal, setRefPrincipal] = useState<string>("");
  const [kmRef, setKmRef] = useState<string>("");
  const [roteiroAcesso, setRoteiroAcesso] = useState<string>("");
  const [pontoConhecido, setPontoConhecido] = useState<string>("");

  /* ======================================================
     UX
  ====================================================== */

  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  /* ======================================================
     DERIVADOS
  ====================================================== */

  const tituloOrigem =
    origem === "bairro" ? "Bairro" : origem === "condominio" ? "Condomínio" : "Área Rural";

  /* ======================================================
     LOAD TERRITÓRIOS
  ====================================================== */

  async function loadTerritorios() {
    if (!isUuid(cidade_id)) return;

    setLoadingTerritorios(true);

    const [bairrosResult, condominiosResult, areasRuraisResult] = await Promise.all([
      supabase
        .schema("gp")
        .from("gp_bairros")
        .select("id,nome,cidade_id,status")
        .eq("cidade_id", cidade_id)
        .order("nome", { ascending: true }),

      supabase
        .schema("gp")
        .from("gp_condominios")
        .select("id,nome,cidade_id,bairro_id,status")
        .eq("cidade_id", cidade_id)
        .order("nome", { ascending: true }),

      supabase
        .schema("gp")
        .from("gp_area_rural")
        .select("id,nome,cidade_id,status")
        .eq("cidade_id", cidade_id)
        .order("nome", { ascending: true }),
    ]);

    if (bairrosResult.error) setErr(bairrosResult.error.message);
    if (condominiosResult.error) setErr(condominiosResult.error.message);
    if (areasRuraisResult.error) setErr(areasRuraisResult.error.message);

    setBairros((bairrosResult.data as BairroRow[]) ?? []);
    setCondominios((condominiosResult.data as CondominioRow[]) ?? []);
    setAreasRurais((areasRuraisResult.data as AreaRuralRow[]) ?? []);

    setLoadingTerritorios(false);
  }

  useEffect(() => {
    void loadTerritorios();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cidade_id]);

  /* ======================================================
     SESSÃO
  ====================================================== */

  async function requireUserId(): Promise<string> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    const uid = data?.session?.user?.id;
    if (!uid) throw new Error("Sessão inválida.");

    return uid;
  }

  /* ======================================================
     TERRITÓRIO — SELECT / CREATE
  ====================================================== */

  /* ======================================================
     LIMPEZA
  ====================================================== */

  function clearCommon() {
    setFullName("");
    setPhone("");
  }

  function clearBairro() {
    setBairroIdSelecionado("");
    setNovoBairroAtivo(false);
    setBairroNome("");
    setQd("");
    setConjunto("");
    setLote("");
    setRuaBairro("");
    setUnidadeBairro("");
    setRefBairro("");
  }

  function clearCondominio() {
    setCondominioIdSelecionado("");
    setNovoCondominioAtivo(false);
    setCondominioNome("");
    setBloco("");
    setUnidadeApto("");
    setRuaCondominio("");
    setQuadraLoteCond("");
    setRefCondominio("");
  }

  function clearAreaRural() {
    setAreaRuralIdSelecionada("");
    setNovaAreaRuralAtiva(false);
    setAreaRuralNome("");
    setPropriedadeNome("");
    setEstradaRef("");
    setRefPrincipal("");
    setKmRef("");
    setRoteiroAcesso("");
    setPontoConhecido("");
  }

  /* ======================================================
     SALVAR
  ====================================================== */

  async function onSave() {
    setErr(null);
    setOk(null);

    try {
      setLoading(true);

      if (!isUuid(cidade_id)) throw new Error("cidade_id inválido.");
      if (!normText(fullName)) throw new Error("Nome completo é obrigatório.");

      const phoneRaw = normText(phone);
      if (!phoneRaw) throw new Error("Telefone é obrigatório.");

      const cleanedPhone = sanitizePhone(phoneRaw);
      if (!cleanedPhone) throw new Error("Telefone inválido. Use DDD + número.");

      await requireUserId();

      let bairro_id: string | null = null;
      let condominio_id: string | null = null;
      let area_rural_id: string | null = null;

      /* ===== BAIRRO ===== */
      if (origem === "bairro") {
        bairro_id = bairroIdSelecionado || null;

        if (!normText(qd)) throw new Error("Quadra (QD) é obrigatório.");
      }

      /* ===== CONDOMÍNIO ===== */
      if (origem === "condominio") {
        if (!condominioIdSelecionado && !normText(condominioNome)) {
          throw new Error("Selecione um condomínio ou crie um novo condomínio.");
        }

        if (!normText(bloco)) throw new Error("Bloco é obrigatório.");
        if (!normText(unidadeApto)) throw new Error("Unidade / Apartamento é obrigatório.");

        condominio_id = condominioIdSelecionado || null;
      }

      /* ===== ÁREA RURAL ===== */
      if (origem === "area_rural") {
        area_rural_id = areaRuralIdSelecionada || null;

        if (!normText(propriedadeNome)) throw new Error("Nome da propriedade é obrigatório.");
        if (!normText(estradaRef)) throw new Error("Estrada / Via de acesso é obrigatório.");
        if (!normText(refPrincipal)) throw new Error("Referência principal é obrigatória.");
      }

      const payload: InsertEleitor = {
        full_name: normText(fullName),
        phone: cleanedPhone,
        cidade_id,
        origem,
        bairro_nome: origem === "bairro" ? normText(bairroNome) || null : null,
        condominio_nome: origem === "condominio" ? normText(condominioNome) || null : null,
        area_rural_nome: origem === "area_rural" ? normText(areaRuralNome) || null : null,

        // XOR territorial: eleitor fica vinculado a apenas uma camada final.
        bairro_id: origem === "bairro" ? bairro_id : null,
        condominio_id: origem === "condominio" ? condominio_id : null,
        area_rural_id: origem === "area_rural" ? area_rural_id : null,

        rua:
          origem === "bairro"
            ? normText(ruaBairro) || null
            : origem === "condominio"
              ? normText(ruaCondominio) || null
              : null,

        unidade:
          origem === "bairro"
            ? normText(unidadeBairro) || null
            : origem === "condominio"
              ? normText(unidadeApto) || null
              : null,

        qd:
          origem === "bairro"
            ? normText(qd) || null
            : origem === "condominio"
              ? normText(quadraLoteCond) || null
              : null,

        conjunto: origem === "bairro" ? normText(conjunto) || null : null,
        lote: origem === "bairro" ? normText(lote) || null : null,
        bloco: origem === "condominio" ? normText(bloco) || null : null,

        ponto_referencia:
          origem === "bairro"
            ? normText(refBairro) || null
            : origem === "condominio"
              ? normText(refCondominio) || null
              : origem === "area_rural"
                ? [normText(refPrincipal), normText(roteiroAcesso), normText(pontoConhecido)]
                    .filter(Boolean)
                    .join(" | ") || null
                : null,

        propriedade_nome: origem === "area_rural" ? normText(propriedadeNome) || null : null,
        estrada_referencia: origem === "area_rural" ? normText(estradaRef) || null : null,
        km_referencia: origem === "area_rural" ? normText(kmRef) || null : null,

      };

      const { error } = await supabase.schema("gp").rpc("rpc_cadastrar_eleitor_campo_v2", {
        p_payload: payload,
      });
      if (error) throw error;

      setOk("Eleitor cadastrado com sucesso.");

      await loadTerritorios();

      clearCommon();
      if (origem === "bairro") clearBairro();
      if (origem === "condominio") clearCondominio();
      if (origem === "area_rural") clearAreaRural();
    } catch (e: any) {
      setErr(e?.message || "Erro desconhecido.");
    } finally {
      setLoading(false);
    }
  }

  /* ======================================================
     UI
  ====================================================== */

  return (
    <div className="gp-page">
      <main className="gp-card" style={{ maxWidth: 1180, width: "100%", margin: "0 auto" }}>
        <section className="gp-card-soft">
          <header
            className="gp-section"
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h1>Cadastro de Eleitor</h1>
              <p className="gp-muted">Cadastro oficial vinculado à origem territorial.</p>
            </div>

            <div
              style={{
                border: "1px solid rgba(212, 161, 42, 0.45)",
                borderRadius: 999,
                padding: "8px 14px",
                color: "#d4a12a",
                fontWeight: 800,
                height: "fit-content",
              }}
            >
              {tituloOrigem}
            </div>
          </header>

          {loadingTerritorios && <p className="gp-muted">Carregando territórios...</p>}
          {err && <p style={{ color: "#ff8f8f" }}>{err}</p>}
          {ok && <p style={{ color: "#7dff9b" }}>{ok}</p>}

          <section className="gp-card-soft" style={{ marginTop: 16 }}>
            <h3>Dados do eleitor</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 12,
              }}
            >
              <input
                className="gp-input"
                placeholder="Nome completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />

              <input
                className="gp-input"
                placeholder="Telefone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </section>

          {origem === "bairro" && (
            <section className="gp-card-soft" style={{ marginTop: 16 }}>
              <h3>Bairro</h3>

              <div className="gp-section">
                <label className="gp-muted">Bairro existente</label>
                <select
                  className="gp-input"
                  value={bairroIdSelecionado}
                  onChange={(e) => {
                    setBairroIdSelecionado(e.target.value);
                    if (e.target.value) {
                      setNovoBairroAtivo(false);
                      setBairroNome("");
                    }
                  }}
                >
                  <option value="">Selecione um bairro</option>
                  {bairros.map((bairro) => (
                    <option key={bairro.id} value={bairro.id}>
                      {bairro.nome}
                    </option>
                  ))}
                </select>

                <button
                  className="gp-btn"
                  type="button"
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setNovoBairroAtivo((value) => !value);
                    setBairroIdSelecionado("");
                  }}
                >
                  {novoBairroAtivo ? "Cancelar novo bairro" : "+ Novo bairro"}
                </button>

                {novoBairroAtivo && (
                  <input
                    className="gp-input"
                    style={{ marginTop: 12 }}
                    placeholder="Nome do novo bairro"
                    value={bairroNome}
                    onChange={(e) => setBairroNome(e.target.value)}
                  />
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                }}
              >
                <input className="gp-input" placeholder="Quadra (QD)" value={qd} onChange={(e) => setQd(e.target.value)} />
                <input className="gp-input" placeholder="Conjunto" value={conjunto} onChange={(e) => setConjunto(e.target.value)} />
                <input className="gp-input" placeholder="Lote" value={lote} onChange={(e) => setLote(e.target.value)} />
                <input className="gp-input" placeholder="Rua" value={ruaBairro} onChange={(e) => setRuaBairro(e.target.value)} />
                <input className="gp-input" placeholder="Unidade" value={unidadeBairro} onChange={(e) => setUnidadeBairro(e.target.value)} />
              </div>

              <textarea
                className="gp-input"
                style={{ marginTop: 12, minHeight: 120, width: "100%" }}
                placeholder="Referência"
                value={refBairro}
                onChange={(e) => setRefBairro(e.target.value)}
              />
            </section>
          )}

          {origem === "condominio" && (
            <section className="gp-card-soft" style={{ marginTop: 16 }}>
              <h3>Condomínio</h3>

              <div className="gp-section">
                <label className="gp-muted">Condomínio da cidade</label>
                <select
                  className="gp-input"
                  value={condominioIdSelecionado}
                  onChange={(e) => {
                    setCondominioIdSelecionado(e.target.value);
                    if (e.target.value) {
                      setNovoCondominioAtivo(false);
                      setCondominioNome("");
                    }
                  }}
                >
                  <option value="">Selecione um condomínio</option>
                  {condominios.map((condominio) => (
                    <option key={condominio.id} value={condominio.id}>
                      {condominio.nome}
                    </option>
                  ))}
                </select>

                <button
                  className="gp-btn"
                  type="button"
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setNovoCondominioAtivo((value) => !value);
                    setCondominioIdSelecionado("");
                  }}
                >
                  {novoCondominioAtivo ? "Cancelar novo condomínio" : "+ Novo condomínio"}
                </button>

                {novoCondominioAtivo && (
                  <input
                    className="gp-input"
                    style={{ marginTop: 12 }}
                    placeholder="Nome do novo condomínio"
                    value={condominioNome}
                    onChange={(e) => setCondominioNome(e.target.value)}
                  />
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                }}
              >
                <input className="gp-input" placeholder="Bloco" value={bloco} onChange={(e) => setBloco(e.target.value)} />
                <input className="gp-input" placeholder="Unidade / Apartamento" value={unidadeApto} onChange={(e) => setUnidadeApto(e.target.value)} />
                <input className="gp-input" placeholder="Rua interna" value={ruaCondominio} onChange={(e) => setRuaCondominio(e.target.value)} />
                <input className="gp-input" placeholder="Quadra / Lote" value={quadraLoteCond} onChange={(e) => setQuadraLoteCond(e.target.value)} />
              </div>

              <textarea
                className="gp-input"
                style={{ marginTop: 12, minHeight: 120, width: "100%" }}
                placeholder="Referência interna"
                value={refCondominio}
                onChange={(e) => setRefCondominio(e.target.value)}
              />
            </section>
          )}

          {origem === "area_rural" && (
            <section className="gp-card-soft" style={{ marginTop: 16 }}>
              <h3>Área Rural</h3>

              <div className="gp-section">
                <label className="gp-muted">Área rural existente</label>
                <select
                  className="gp-input"
                  value={areaRuralIdSelecionada}
                  onChange={(e) => {
                    setAreaRuralIdSelecionada(e.target.value);
                    if (e.target.value) {
                      setNovaAreaRuralAtiva(false);
                      setAreaRuralNome("");
                    }
                  }}
                >
                  <option value="">Selecione uma área rural</option>
                  {areasRurais.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.nome}
                    </option>
                  ))}
                </select>

                <button
                  className="gp-btn"
                  type="button"
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setNovaAreaRuralAtiva((value) => !value);
                    setAreaRuralIdSelecionada("");
                  }}
                >
                  {novaAreaRuralAtiva ? "Cancelar nova área rural" : "+ Nova área rural"}
                </button>

                {novaAreaRuralAtiva && (
                  <input
                    className="gp-input"
                    style={{ marginTop: 12 }}
                    placeholder="Nome da nova área rural / núcleo rural"
                    value={areaRuralNome}
                    onChange={(e) => setAreaRuralNome(e.target.value)}
                  />
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                }}
              >
                <input className="gp-input" placeholder="Nome da propriedade" value={propriedadeNome} onChange={(e) => setPropriedadeNome(e.target.value)} />
                <input className="gp-input" placeholder="Estrada / Via de acesso" value={estradaRef} onChange={(e) => setEstradaRef(e.target.value)} />
                <input className="gp-input" placeholder="KM de referência" value={kmRef} onChange={(e) => setKmRef(e.target.value)} />
              </div>

              <textarea
                className="gp-input"
                style={{ marginTop: 12, minHeight: 120, width: "100%" }}
                placeholder="Referência principal"
                value={refPrincipal}
                onChange={(e) => setRefPrincipal(e.target.value)}
              />

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: 12,
                  marginTop: 12,
                }}
              >
                <textarea
                  className="gp-input"
                  style={{ minHeight: 120, width: "100%" }}
                  placeholder="Roteiro de acesso"
                  value={roteiroAcesso}
                  onChange={(e) => setRoteiroAcesso(e.target.value)}
                />

                <textarea
                  className="gp-input"
                  style={{ minHeight: 120, width: "100%" }}
                  placeholder="Ponto conhecido"
                  value={pontoConhecido}
                  onChange={(e) => setPontoConhecido(e.target.value)}
                />
              </div>
            </section>
          )}

          <div style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button className="gp-btn" type="button" onClick={onSave} disabled={loading}>
              {loading ? "Salvando..." : "Salvar Eleitor"}
            </button>

            <button className="gp-btn" type="button" onClick={() => nav(-1)}>
              Voltar
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
