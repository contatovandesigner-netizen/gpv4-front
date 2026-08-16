import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type RoleRow = { role: string; status: string };
type AccessLevel = "PUBLIC" | "RESTRICTED";

type AgendaRow = {
  id: string;
  titulo: string | null;
  descricao: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: string | null;
  access_level: AccessLevel | null;
  created_at: string | null;
  updated_at: string | null;
};

type AgendaAssetRow = {
  id: string;
  agenda_id: string;
  file_name: string;
  file_type: string;
  storage_path: string;
  created_at: string | null;
  archived_at?: string | null;
};

type MaterialItem = {
  id: string;
  agenda_id: string;
  agenda_titulo: string | null;
  agenda_descricao: string | null;
  agenda_access_level: AccessLevel | null;
  agenda_status: string | null;
  agenda_data_inicio: string | null;
  file_name: string;
  file_type: string;
  storage_path: string;
  created_at: string | null;
};

function normalizeRole(r: string) {
  return (r ?? "").trim().toUpperCase().replace(/\s+/g, "_");
}

function hasAnyRole(userRoles: string[], allowed: string[]) {
  return userRoles.some((r) => allowed.includes(r));
}

function fmtAccessLabel(v: AccessLevel | null | undefined) {
  if (v === "RESTRICTED") return "RESTRITA";
  if (v === "PUBLIC") return "PÚBLICA";
  return "-";
}

function fmtDateTimeBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR");
}

function safeDownloadName(fileName: string | null | undefined) {
  const base = (fileName ?? "arquivo").trim();
  return base.length ? base : "arquivo";
}

function fileNameFromPath(path: string) {
  const clean = String(path || "").trim();
  const parts = clean.split("/");
  return parts[parts.length - 1] || "arquivo";
}

function getAssetKind(fileName: string, fileType: string | null | undefined) {
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  const mime = (fileType || "").toLowerCase();

  if (mime.includes("pdf") || ext === "pdf") return "PDF";
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext)) return "IMAGEM";
  if (mime.startsWith("video/") || ["mp4", "mov"].includes(ext)) return "VÍDEO";
  if (["doc", "docx"].includes(ext)) return "DOCUMENTO";
  if (["xls", "xlsx"].includes(ext)) return "PLANILHA";
  if (["ppt", "pptx"].includes(ext)) return "APRESENTAÇÃO";
  return "ARQUIVO";
}

function getAssetIcon(fileName: string, fileType: string | null | undefined) {
  const kind = getAssetKind(fileName, fileType);
  if (kind === "PDF") return "📕";
  if (kind === "IMAGEM") return "🖼️";
  if (kind === "VÍDEO") return "🎬";
  if (kind === "DOCUMENTO") return "📄";
  if (kind === "PLANILHA") return "📊";
  if (kind === "APRESENTAÇÃO") return "🖥️";
  return "📎";
}

const UI = {
  container: {
    maxWidth: 1180,
    margin: "0 auto",
    padding: "28px 24px 40px",
  } as const,
  pageShell: {
    display: "grid",
    gap: 20,
  } as const,
  heroCard: {
    background: "linear-gradient(180deg, rgba(5,24,20,0.92) 0%, rgba(4,18,15,0.94) 100%)",
    border: "1px solid rgba(211,160,40,0.16)",
    borderRadius: 28,
    padding: 24,
    boxShadow: "0 18px 48px rgba(0,0,0,0.28)",
  } as const,
  sectionCard: {
    background: "linear-gradient(180deg, rgba(5,24,20,0.86) 0%, rgba(4,18,15,0.9) 100%)",
    border: "1px solid rgba(211,160,40,0.14)",
    borderRadius: 24,
    padding: 22,
    boxShadow: "0 14px 34px rgba(0,0,0,0.20)",
  } as const,
  softCard: {
    background: "rgba(4, 18, 15, 0.56)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 20,
    padding: 18,
  } as const,
  title: {
    margin: 0,
    fontSize: "clamp(2.1rem, 4vw, 3rem)",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.02em",
    color: "#d3a028",
  } as const,
  eyebrow: {
    color: "#d3a028",
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: "0.16em",
    textTransform: "uppercase" as const,
    opacity: 0.92,
  },
  subtitle: {
    margin: 0,
    color: "rgba(242,242,242,0.82)",
    fontSize: 16,
    lineHeight: 1.55,
    maxWidth: 820,
  } as const,
  statCard: {
    background: "rgba(4,18,15,0.52)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 18,
    padding: "14px 16px",
    minHeight: 84,
    display: "grid",
    alignContent: "space-between",
  } as const,
  statLabel: {
    color: "rgba(242,242,242,0.72)",
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
  } as const,
  statValue: {
    color: "#f2f2f2",
    fontSize: 26,
    fontWeight: 900,
    lineHeight: 1,
  } as const,
  badgeBase: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.03em",
    border: "1px solid transparent",
  } as const,
  input: {
    width: "100%",
    minHeight: 48,
    padding: "0 14px",
    borderRadius: 14,
    border: "1px solid rgba(211,160,40,0.16)",
    background: "rgba(2,14,12,0.62)",
    color: "#f2f2f2",
    outline: "none",
    boxSizing: "border-box" as const,
  },
};

function getAccessBadgeStyle(level: AccessLevel | null | undefined) {
  if (level === "PUBLIC") {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
    };
  }

  if (level === "RESTRICTED") {
    return {
      ...UI.badgeBase,
      color: "#ffd58a",
      background: "rgba(160, 115, 19, 0.16)",
      borderColor: "rgba(211,160,40,0.24)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#d8d8d8",
    background: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.10)",
  };
}

export default function Materiais() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [items, setItems] = useState<MaterialItem[]>([]);
  const [q, setQ] = useState("");
  const [isPublicMode, setIsPublicMode] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const canReadRestricted = useMemo(() => {
    if (isPublicMode) return false;
    return hasAnyRole(roles, [
      "CIO",
      "CIO_ADJ",
      "COORD_GERAL",
      "COORD_TERRITORIO",
      "COORD_LOGISTICA",
      "COORDENADOR_JURIDICO",
      "COORDENADOR_CONTABIL",
      "COORDENADOR_DE_COMUNICACAO",
    ]);
  }, [roles, isPublicMode]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return items;

    return items.filter((m) => {
      const a = (m.agenda_titulo || "").toLowerCase();
      const b = (m.agenda_descricao || "").toLowerCase();
      const c = (m.file_name || "").toLowerCase();
      const d = (m.file_type || "").toLowerCase();
      const e = (m.storage_path || "").toLowerCase();
      return a.includes(term) || b.includes(term) || c.includes(term) || d.includes(term) || e.includes(term);
    });
  }, [items, q]);

  const publicos = useMemo(
    () => filtered.filter((m) => m.agenda_access_level === "PUBLIC"),
    [filtered]
  );

  const restritos = useMemo(
    () => filtered.filter((m) => m.agenda_access_level === "RESTRICTED"),
    [filtered]
  );

  async function loadAgendaRows(allowRestricted: boolean) {
    let query = supabase
      .schema("gp")
      .from(allowRestricted ? "v_agenda_interna_v1" : "v_agenda_publica_v1")
      .select("id,titulo,descricao,data_inicio,data_fim,status,access_level,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(500);

    if (!allowRestricted) {
      query = query.eq("access_level", "PUBLIC");
    }

    const { data, error } = await query;
    if (error) throw error;
    return ((data as AgendaRow[]) || []).filter((row) => row.id);
  }

  async function loadAssetRowsByView() {
    const { data, error } = await supabase
      .schema("gp")
      .from("v_agenda_assets_ativos")
      .select("id,agenda_id,file_name,file_type,storage_path,created_at")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) throw error;
    return (data as AgendaAssetRow[]) || [];
  }

  async function loadAssetRowsByTable() {
    const { data, error } = await supabase
      .schema("gp")
      .from("gp_agenda_assets")
      .select("id,agenda_id,file_name,file_type,storage_path,created_at,archived_at")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) throw error;
    return (data as AgendaAssetRow[]) || [];
  }

  useEffect(() => {
    let alive = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const { data: authData, error: authError } = await supabase.auth.getSession();

        if (authError) {
          throw authError;
        }

        const session = authData?.session;

        if (!session) {
          if (!alive) return;
          setIsPublicMode(true);
          setRoles([]);
          const agendaRows = await loadAgendaRows(false);

          let assetRows: AgendaAssetRow[] = [];
          try {
            assetRows = await loadAssetRowsByView();
          } catch {
            assetRows = await loadAssetRowsByTable();
          }

          const agendaMap = new Map<string, AgendaRow>();
          agendaRows.forEach((row) => agendaMap.set(row.id, row));

          const merged = assetRows
            .filter((asset) => agendaMap.has(asset.agenda_id))
            .map<MaterialItem>((asset) => {
              const agenda = agendaMap.get(asset.agenda_id)!;
              return {
                id: asset.id,
                agenda_id: asset.agenda_id,
                agenda_titulo: agenda.titulo,
                agenda_descricao: agenda.descricao,
                agenda_access_level: agenda.access_level,
                agenda_status: agenda.status,
                agenda_data_inicio: agenda.data_inicio,
                file_name: asset.file_name,
                file_type: asset.file_type,
                storage_path: asset.storage_path,
                created_at: asset.created_at,
              };
            });

          if (!alive) return;
          setItems(merged);
          setLoading(false);
          return;
        }

        const { data: rolesData, error: rolesError } = await supabase
          .schema("gp")
          .from("role_assignments")
          .select("role,status")
          .eq("user_id", session.user.id)
          .eq("status", "ACTIVE");

        if (rolesError) throw rolesError;

        const activeRoles = ((rolesData as RoleRow[]) || [])
          .filter((r) => r.status === "ACTIVE")
          .map((r) => normalizeRole(r.role));

        if (!alive) return;
        setIsPublicMode(false);
        setRoles(activeRoles);

        const allowRestricted = hasAnyRole(activeRoles, [
          "CIO",
          "CIO_ADJ",
          "COORD_GERAL",
          "COORD_TERRITORIO",
          "COORD_LOGISTICA",
          "COORDENADOR_JURIDICO",
          "COORDENADOR_CONTABIL",
          "COORDENADOR_DE_COMUNICACAO",
        ]);

        const agendaRows = await loadAgendaRows(allowRestricted);

        let assetRows: AgendaAssetRow[] = [];
        try {
          assetRows = await loadAssetRowsByView();
        } catch {
          assetRows = await loadAssetRowsByTable();
        }

        const agendaMap = new Map<string, AgendaRow>();
        agendaRows.forEach((row) => agendaMap.set(row.id, row));

        const merged = assetRows
          .filter((asset) => agendaMap.has(asset.agenda_id))
          .map<MaterialItem>((asset) => {
            const agenda = agendaMap.get(asset.agenda_id)!;
            return {
              id: asset.id,
              agenda_id: asset.agenda_id,
              agenda_titulo: agenda.titulo,
              agenda_descricao: agenda.descricao,
              agenda_access_level: agenda.access_level,
              agenda_status: agenda.status,
              agenda_data_inicio: agenda.data_inicio,
              file_name: asset.file_name,
              file_type: asset.file_type,
              storage_path: asset.storage_path,
              created_at: asset.created_at,
            };
          });

        if (!alive) return;
        setItems(merged);
        setLoading(false);
      } catch (e: any) {
        console.error("[Materiais] load error:", e);
        if (!alive) return;
        setItems([]);
        setError(e?.message ?? "Falha ao carregar materiais.");
        setLoading(false);
      }
    }

    load();

    return () => {
      alive = false;
    };
  }, []);

  async function onDownload(item: MaterialItem) {
    try {
      setDownloadingId(item.id);
      setError(null);

      const { data, error } = await supabase.storage.from("gp-materials").download(item.storage_path);

      if (error) {
        throw error;
      }

      const blob = data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeDownloadName(item.file_name || fileNameFromPath(item.storage_path));
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      console.error("[Materiais] download error:", e);
      setError(e?.message ?? "Falha ao baixar o material.");
    } finally {
      setDownloadingId(null);
    }
  }

  function renderResumoCard(label: string, value: string, helper?: string) {
    return (
      <div style={UI.statCard}>
        <div style={UI.statLabel}>{label}</div>
        <div style={UI.statValue}>{value}</div>
        {helper ? <div style={{ color: "rgba(242,242,242,0.55)", fontSize: 12 }}>{helper}</div> : <div />}
      </div>
    );
  }

  return (
    <div style={UI.container}>
      <div style={UI.pageShell}>
        <section style={UI.heroCard}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 18,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 12 }}>
              <div style={UI.eyebrow}>Biblioteca operacional</div>
              <h1 style={UI.title}>Materiais</h1>
              <p style={UI.subtitle}>
                Biblioteca agregada dos anexos oficiais já vinculados à Agenda. Não existem materiais soltos neste
                modelo: tudo aqui vem diretamente do fluxo oficial da Agenda.
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button className="gp-btn" onClick={() => navigate("/agenda")}>
                Agenda
              </button>

              <button className="gp-btn" onClick={() => navigate(-1)}>
                Voltar
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              marginTop: 18,
            }}
          >
            {renderResumoCard("Itens visíveis", String(filtered.length), isPublicMode ? "modo público" : "modo atual")}
            {renderResumoCard("Públicos", String(publicos.length), "anexos públicos")}
            {renderResumoCard("Restritos", String(restritos.length), canReadRestricted ? "visíveis" : "bloqueados")}
            {renderResumoCard("Origem", "Agenda", "assets vinculados")}
          </div>
        </section>

        <section style={UI.sectionCard}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(280px, 1fr) auto auto",
              gap: 12,
              alignItems: "center",
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por agenda, descrição, arquivo ou tipo..."
              style={UI.input}
            />

            <div
              style={{
                ...UI.badgeBase,
                color: "#f2f2f2",
                background: "rgba(211,160,40,0.08)",
                borderColor: "rgba(211,160,40,0.16)",
                justifyContent: "center",
              }}
            >
              {loading ? "Carregando..." : `${filtered.length} itens`}
            </div>

            <div style={getAccessBadgeStyle(isPublicMode ? "PUBLIC" : canReadRestricted ? "RESTRICTED" : "PUBLIC")}>
              {isPublicMode ? "Leitura pública" : canReadRestricted ? "Leitura pública + restrita" : "Leitura pública"}
            </div>
          </div>

          {error && (
            <div
              style={{
                marginTop: 16,
                color: "#ff8d8d",
                fontWeight: 800,
                background: "rgba(120,24,24,0.18)",
                border: "1px solid rgba(255,107,107,0.16)",
                borderRadius: 14,
                padding: "12px 14px",
              }}
            >
              {error}
            </div>
          )}
        </section>

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 14 }}>
            <div style={UI.eyebrow}>Materiais públicos</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Acesso público</div>

            {loading ? (
              <div style={{ color: "rgba(242,242,242,0.72)" }}>Carregando materiais públicos…</div>
            ) : publicos.length === 0 ? (
              <div style={{ ...UI.softCard, color: "rgba(242,242,242,0.72)" }}>
                Nenhum anexo público disponível.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {publicos.map((item) => (
                  <div key={item.id} style={UI.softCard}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto",
                        gap: 14,
                        alignItems: "center",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ fontSize: 18 }}>{getAssetIcon(item.file_name, item.file_type)}</span>
                          <div
                            style={{
                              fontWeight: 900,
                              color: "#f2f2f2",
                              fontSize: 18,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={item.file_name}
                          >
                            {item.file_name || fileNameFromPath(item.storage_path)}
                          </div>
                          <span style={getAccessBadgeStyle(item.agenda_access_level)}>
                            {fmtAccessLabel(item.agenda_access_level)}
                          </span>
                        </div>

                        <div style={{ marginTop: 8, color: "#f2f2f2", fontWeight: 800 }}>
                          {item.agenda_titulo || "Agenda sem título"}
                        </div>

                        {item.agenda_descricao ? (
                          <div style={{ marginTop: 6, color: "rgba(242,242,242,0.72)", lineHeight: 1.6 }}>
                            {item.agenda_descricao}
                          </div>
                        ) : null}

                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            flexWrap: "wrap",
                            marginTop: 10,
                            fontSize: 12,
                            color: "rgba(242,242,242,0.62)",
                          }}
                        >
                          <span>{getAssetKind(item.file_name, item.file_type)}</span>
                          <span>{item.file_type || "-"}</span>
                          <span>{fmtDateTimeBR(item.created_at)}</span>
                          <span>{item.agenda_data_inicio ? `Agenda: ${fmtDateTimeBR(item.agenda_data_inicio)}` : "Sem data na agenda"}</span>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          className="gp-btn"
                          onClick={() => navigate(`/agenda`)}
                        >
                          Ver agenda
                        </button>

                        <button
                          className="gp-btn"
                          onClick={() => onDownload(item)}
                          disabled={downloadingId === item.id}
                        >
                          {downloadingId === item.id ? "Baixando..." : "Baixar"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 14 }}>
            <div style={UI.eyebrow}>Materiais restritos</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Acesso restrito</div>

            {loading ? (
              <div style={{ color: "rgba(242,242,242,0.72)" }}>Carregando materiais restritos…</div>
            ) : restritos.length === 0 ? (
              <div style={{ ...UI.softCard, color: "rgba(242,242,242,0.72)" }}>
                {canReadRestricted
                  ? "Nenhum anexo restrito disponível."
                  : "Nenhum material restrito visível para este acesso."}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {restritos.map((item) => (
                  <div key={item.id} style={UI.softCard}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto",
                        gap: 14,
                        alignItems: "center",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ fontSize: 18 }}>{getAssetIcon(item.file_name, item.file_type)}</span>
                          <div
                            style={{
                              fontWeight: 900,
                              color: "#f2f2f2",
                              fontSize: 18,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={item.file_name}
                          >
                            {item.file_name || fileNameFromPath(item.storage_path)}
                          </div>
                          <span style={getAccessBadgeStyle(item.agenda_access_level)}>
                            {fmtAccessLabel(item.agenda_access_level)}
                          </span>
                        </div>

                        <div style={{ marginTop: 8, color: "#f2f2f2", fontWeight: 800 }}>
                          {item.agenda_titulo || "Agenda sem título"}
                        </div>

                        {item.agenda_descricao ? (
                          <div style={{ marginTop: 6, color: "rgba(242,242,242,0.72)", lineHeight: 1.6 }}>
                            {item.agenda_descricao}
                          </div>
                        ) : null}

                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            flexWrap: "wrap",
                            marginTop: 10,
                            fontSize: 12,
                            color: "rgba(242,242,242,0.62)",
                          }}
                        >
                          <span>{getAssetKind(item.file_name, item.file_type)}</span>
                          <span>{item.file_type || "-"}</span>
                          <span>{fmtDateTimeBR(item.created_at)}</span>
                          <span>{item.agenda_data_inicio ? `Agenda: ${fmtDateTimeBR(item.agenda_data_inicio)}` : "Sem data na agenda"}</span>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          className="gp-btn"
                          onClick={() => navigate(`/agenda`)}
                        >
                          Ver agenda
                        </button>

                        <button
                          className="gp-btn"
                          onClick={() => onDownload(item)}
                          disabled={downloadingId === item.id}
                        >
                          {downloadingId === item.id ? "Baixando..." : "Baixar"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
