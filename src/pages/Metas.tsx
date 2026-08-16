import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type MetaTipo = "ELEITORES" | "PERSONALIZADA";
type AccessLevel = "PUBLIC" | "RESTRICTED";

type MetaRow = {
  id: string;
  titulo: string;
  descricao: string | null;
  tipo: string | null;
  status: string | null;
  meta_valor: number | null;
  realizado_valor: number | null;
  percentual_execucao: number | null;
  semaforo: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  created_at: string | null;
  access_level?: string | null;
  agenda_id?: string | null;
  ciclo_operacional?: string | null;
  pasta_responsavel?: string | null;
};

type FormState = {
  titulo: string;
  descricao: string;
  tipo: MetaTipo;
  meta_valor: string;
  realizado_valor: string;
  status: string;
  data_inicio: string;
  data_fim: string;
  access_level: AccessLevel;
  pasta_responsavel: string;
  publicarNaAgenda: boolean;
  agenda_titulo: string;
  agenda_descricao: string;
  anexo: File | null;
};

const SUPERIOR_ROLES = new Set(["CIO", "CIO_ADJ", "COORD_GERAL"]);

const OPERATIONAL_ROLES = new Set(["ASSESSOR", "COLABORADOR", "APOIADOR"]);

const COORDINATOR_FOLDER_BY_ROLE: Record<string, string> = {
  "COORDENADOR DE COMUNICACAO": "COMUNICACAO",
  "COORDENADOR DE MIDIAS DIGITAIS": "MIDIAS DIGITAIS",
  "COORDENADOR DE MATERIAIS DIGITAIS": "MATERIAIS DIGITAIS",
  "COORDENADOR DE TERRITORIO": "TERRITORIO",
  "COORDENADOR DE CADASTROS": "CADASTROS",
  "COORDENADOR DE MOBILIZACAO": "MOBILIZACAO",
  "COORDENADOR DE LOGISTICA": "LOGISTICA",
  "COORDENADOR DE OPERACOES DE CAMPO": "OPERACOES DE CAMPO",
  "COORDENADOR DE AGENDA E EVENTOS": "AGENDA E EVENTOS",
};

const SUPERIOR_FOLDERS = [
  "SOBERANA",
  "COMUNICACAO",
  "MIDIAS DIGITAIS",
  "MATERIAIS DIGITAIS",
  "TERRITORIO",
  "CADASTROS",
  "MOBILIZACAO",
  "LOGISTICA",
  "OPERACOES DE CAMPO",
  "AGENDA E EVENTOS",
];

const INITIAL_FORM: FormState = {
  titulo: "",
  descricao: "",
  tipo: "ELEITORES",
  meta_valor: "",
  realizado_valor: "0",
  status: "ATIVA",
  data_inicio: new Date().toISOString().slice(0, 10),
  data_fim: "",
  access_level: "PUBLIC",
  pasta_responsavel: "SOBERANA",
  publicarNaAgenda: false,
  agenda_titulo: "",
  agenda_descricao: "",
  anexo: null,
};

function normalizeRole(value: string | null | undefined) {
  return String(value || "").trim().toUpperCase();
}

function fmtNumber(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function fmtPercent(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtDate(value: string | null | undefined) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("pt-BR");
}

function semaforoTone(semaforo: string | null | undefined) {
  const s = (semaforo || "").toUpperCase();

  if (s === "VERDE") {
    return { border: "rgba(54,179,126,0.35)", bg: "rgba(54,179,126,0.10)", color: "#8CF0BE" };
  }

  if (s === "AMARELO") {
    return { border: "rgba(212,175,55,0.35)", bg: "rgba(212,175,55,0.12)", color: "#F2D06B" };
  }

  if (s === "VERMELHO") {
    return { border: "rgba(255,92,92,0.35)", bg: "rgba(255,92,92,0.10)", color: "#FF9B9B" };
  }

  return { border: "rgba(212,175,55,0.25)", bg: "rgba(255,255,255,0.03)", color: "#F4E5A6" };
}

function accessTone(accessLevel: string | null | undefined) {
  const value = (accessLevel || "").toUpperCase();

  if (value === "RESTRICTED") {
    return { border: "rgba(255,92,92,0.35)", bg: "rgba(255,92,92,0.10)", color: "#FFB3B3", label: "Restrito" };
  }

  return { border: "rgba(54,179,126,0.35)", bg: "rgba(54,179,126,0.10)", color: "#9DF1C6", label: "Público" };
}

export default function MetasPage() {
  const navigate = useNavigate();

  const [metas, setMetas] = useState<MetaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [currentRoles, setCurrentRoles] = useState<string[]>([]);
  const [roleLoading, setRoleLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<MetaRow | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isSuperior = currentRoles.some((role) => SUPERIOR_ROLES.has(normalizeRole(role)));
  const coordinatorFolder = currentRoles
    .map((role) => COORDINATOR_FOLDER_BY_ROLE[normalizeRole(role)])
    .find(Boolean);
  const isCoordinator = Boolean(coordinatorFolder);
  const isOperational = currentRoles.some((role) => OPERATIONAL_ROLES.has(normalizeRole(role)));

  const canAccessPage = isSuperior || isCoordinator || isOperational;
  const canManageMetas = isSuperior || isCoordinator;
  const canDeleteConsciously = isSuperior;

  const availableFolders = useMemo(() => {
    if (isSuperior) return SUPERIOR_FOLDERS;
    if (coordinatorFolder) return [coordinatorFolder];
    return [];
  }, [isSuperior, coordinatorFolder]);

  useEffect(() => {
    if (roleLoading) return;

    if (isSuperior) {
      setForm((prev) => ({
        ...prev,
        pasta_responsavel: SUPERIOR_FOLDERS.includes(prev.pasta_responsavel)
          ? prev.pasta_responsavel
          : "SOBERANA",
      }));
      return;
    }

    if (coordinatorFolder) {
      setForm((prev) => ({ ...prev, pasta_responsavel: coordinatorFolder }));
    }
  }, [roleLoading, isSuperior, coordinatorFolder]);

  async function loadCurrentUserRoles() {
    setRoleLoading(true);

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;

    if (!userId) {
      setCurrentRoles([]);
      setRoleLoading(false);
      return;
    }

    const { data, error } = await supabase
      .schema("gp")
      .from("role_assignments")
      .select("role,status")
      .eq("user_id", userId)
      .eq("status", "ACTIVE");

    if (error) {
      console.warn("Erro ao carregar roles do usuário:", error.message);
      setCurrentRoles([]);
    } else {
      setCurrentRoles(
        ((data || []) as Array<{ role?: string | null }>).map((item) =>
          normalizeRole(item.role)
        )
      );
    }

    setRoleLoading(false);
  }

  async function load() {
    setLoading(true);
    setError(null);

    const { data, error } = await supabase
      .schema("gp")
      .from("v_metas_semaforo")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(`Erro ao carregar metas: ${error.message}`);
      setMetas([]);
    } else {
      setMetas((data as MetaRow[]) || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
    loadCurrentUserRoles();
  }, []);

  async function handleCreateMeta(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user?.id) {
        throw new Error("Usuário não autenticado.");
      }

      if (!canManageMetas) {
        throw new Error("Usuário sem permissão para criar metas.");
      }

      if (!form.titulo.trim()) {
        throw new Error("Informe o título da meta.");
      }

      if (!form.meta_valor || Number(form.meta_valor) <= 0) {
        throw new Error("Informe um valor de meta válido.");
      }

      const pastaResponsavel = isSuperior ? form.pasta_responsavel : coordinatorFolder;

      if (!pastaResponsavel) {
        throw new Error("Pasta responsável não identificada para esta role.");
      }

      if (!isSuperior && coordinatorFolder && pastaResponsavel !== coordinatorFolder) {
        throw new Error("Coordenador só pode publicar metas na própria pasta.");
      }

      if (form.publicarNaAgenda && !form.data_inicio) {
        throw new Error("Informe a data de início para publicar na Agenda.");
      }

      const metaId = crypto.randomUUID();

      const metaPayload = {
        id: metaId,
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim() || null,
        tipo: form.tipo,
        meta_valor: Number(form.meta_valor || 0),
        realizado_valor: Number(form.realizado_valor || 0),
        status: form.status,
        data_inicio: form.data_inicio,
        data_fim: form.data_fim || null,
        access_level: form.access_level,
        pasta_responsavel: pastaResponsavel,
        created_by: session.user.id,
        deleted_at: null,
      };

      const { error: metaError } = await supabase
        .schema("gp")
        .from("gp_metas")
        .insert([metaPayload]);

      if (metaError) {
        throw new Error(metaError.message);
      }

      let agendaId: string | null = null;

      if (form.publicarNaAgenda) {
        const agendaPayload = {
          titulo: form.agenda_titulo.trim() || form.titulo.trim(),
          descricao: form.agenda_descricao.trim() || form.descricao.trim() || null,
          access_level: form.access_level,
          data_inicio: form.data_inicio || null,
          data_fim: form.data_fim || null,
        };

        const { data: agendaData, error: agendaError } = await supabase
          .schema("gp")
          .from("gp_agenda")
          .insert([agendaPayload])
          .select("id")
          .single();

        if (agendaError) {
          throw new Error(`Erro ao criar item da agenda: ${agendaError.message}`);
        }

        agendaId = agendaData?.id ?? null;

        if (agendaId) {
          const { error: updateMetaError } = await supabase
            .schema("gp")
            .from("gp_metas")
            .update({ agenda_id: agendaId })
            .eq("id", metaId);

          if (updateMetaError) {
            throw new Error(`Erro ao vincular meta à agenda: ${updateMetaError.message}`);
          }
        }

        if (agendaId && form.anexo) {
          const originalName = form.anexo.name || "arquivo";
          const ext = originalName.includes(".") ? originalName.split(".").pop() : "";
          const fileName = `${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
          const storagePath = `agenda/${agendaId}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from("gp-materials")
            .upload(storagePath, form.anexo, {
              cacheControl: "3600",
              upsert: false,
            });

          if (uploadError) {
            throw new Error(`Erro ao enviar anexo: ${uploadError.message}`);
          }

          const assetPayload = {
            agenda_id: agendaId,
            storage_path: storagePath,
            file_name: originalName,
            file_type: form.anexo.type || "application/octet-stream",
            created_by: session.user.id,
          };

          const { error: assetError } = await supabase
            .schema("gp")
            .from("gp_agenda_assets")
            .insert([assetPayload]);

          if (assetError) {
            throw new Error(`Erro ao registrar anexo da agenda: ${assetError.message}`);
          }
        }
      }

      setSuccessMsg("Meta criada com sucesso.");
      setForm({
        ...INITIAL_FORM,
        data_inicio: new Date().toISOString().slice(0, 10),
        pasta_responsavel: isSuperior ? "SOBERANA" : coordinatorFolder || "",
      });

      await load();
    } catch (err: any) {
      setError(`Erro ao criar meta: ${err.message || "Erro desconhecido."}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMetaConsciente() {
    if (!deleteTarget) return;

    const reason = deleteReason.trim();

    if (!canDeleteConsciously) {
      setError("Usuário sem permissão para delete consciente de metas.");
      return;
    }

    if (reason.length < 5) {
      setError("Informe um motivo objetivo para o delete consciente.");
      return;
    }

    setDeletingId(deleteTarget.id);
    setError(null);
    setSuccessMsg(null);

    const { error } = await supabase.schema("gp").rpc("rpc_delete_consciente_meta", {
      p_meta_id: deleteTarget.id,
      p_reason: reason,
    });

    if (error) {
      setError(`Erro ao executar delete consciente: ${error.message}`);
    } else {
      setSuccessMsg("Meta removida da operação viva com delete consciente.");
      setDeleteTarget(null);
      setDeleteReason("");
      await load();
    }

    setDeletingId(null);
  }

  const resumo = useMemo(() => {
    const total = metas.length;
    const vermelhas = metas.filter((m) => (m.semaforo || "").toUpperCase() === "VERMELHO").length;
    const amarelas = metas.filter((m) => (m.semaforo || "").toUpperCase() === "AMARELO").length;
    const verdes = metas.filter((m) => (m.semaforo || "").toUpperCase() === "VERDE").length;

    return { total, vermelhas, amarelas, verdes };
  }, [metas]);

  if (roleLoading) {
    return (
      <div className="gp-metas-page">
        <div className="gp-metas-shell">
          <div className="gp-empty">Validando permissões do usuário...</div>
        </div>
      </div>
    );
  }

  if (!canAccessPage) {
    return (
      <div className="gp-metas-page">
        <div className="gp-metas-shell">
          <header className="gp-metas-hero">
            <div>
              <div className="gp-metas-eyebrow">ACESSO BLOQUEADO</div>
              <h1 className="gp-metas-title">Metas e Objetivos</h1>
              <p className="gp-metas-subtitle">
                Seu perfil atual não possui permissão para acessar este módulo.
              </p>
            </div>
            <div className="gp-metas-actions">
              <button className="gp-btn gp-btn--ghost" onClick={() => navigate("/dashboard")}>
                Voltar ao Dashboard
              </button>
            </div>
          </header>
        </div>
      </div>
    );
  }

  return (
    <div className="gp-metas-page">
      <div className="gp-metas-shell">
        <header className="gp-metas-hero">
          <div>
            <div className="gp-metas-eyebrow">GOVERNANÇA ESTRATÉGICA</div>
            <h1 className="gp-metas-title">Metas e Objetivos</h1>
            <p className="gp-metas-subtitle">
              Criação, acompanhamento e leitura do semáforo de execução das metas da operação.
            </p>
          </div>

          <div className="gp-metas-actions">
            <button className="gp-btn gp-btn--ghost" onClick={() => navigate("/dashboard")}>
              Voltar ao Dashboard
            </button>
            <button className="gp-btn gp-btn--primary" onClick={load}>
              Atualizar
            </button>
          </div>
        </header>

        {error && <div className="gp-alert gp-alert--error">{error}</div>}
        {successMsg && <div className="gp-alert gp-alert--success">{successMsg}</div>}

        <section className="gp-section">
          <div className="gp-section-head">
            <h2>Resumo Executivo</h2>
            <p>Leitura rápida do estado atual das metas.</p>
          </div>

          <div className="gp-kpi-grid">
            <div className="gp-kpi-card">
              <div className="gp-kpi-label">Total de metas</div>
              <div className="gp-kpi-value">{fmtNumber(resumo.total)}</div>
            </div>
            <div className="gp-kpi-card">
              <div className="gp-kpi-label">Em vermelho</div>
              <div className="gp-kpi-value">{fmtNumber(resumo.vermelhas)}</div>
            </div>
            <div className="gp-kpi-card">
              <div className="gp-kpi-label">Em amarelo</div>
              <div className="gp-kpi-value">{fmtNumber(resumo.amarelas)}</div>
            </div>
            <div className="gp-kpi-card">
              <div className="gp-kpi-label">Em verde</div>
              <div className="gp-kpi-value">{fmtNumber(resumo.verdes)}</div>
            </div>
          </div>
        </section>

        {canManageMetas && (
          <section className="gp-section">
            <div className="gp-section-head">
              <h2>Criar Meta / Objetivo</h2>
              <p>
                Este formulário grava diretamente em <b>gp.gp_metas</b>.
              </p>
            </div>

            <form className="gp-form-grid" onSubmit={handleCreateMeta}>
              <div className="gp-field gp-field--full">
                <label>Título</label>
                <input
                  value={form.titulo}
                  onChange={(e) => setForm((prev) => ({ ...prev, titulo: e.target.value }))}
                  placeholder="Ex.: Meta de expansão territorial"
                  required
                />
              </div>

              <div className="gp-field gp-field--full">
                <label>Descrição / Objetivo</label>
                <textarea
                  value={form.descricao}
                  onChange={(e) => setForm((prev) => ({ ...prev, descricao: e.target.value }))}
                  placeholder="Descreva o objetivo estratégico desta meta"
                  rows={4}
                />
              </div>

              <div className="gp-field">
                <label>Tipo</label>
                <select
                  value={form.tipo}
                  onChange={(e) => setForm((prev) => ({ ...prev, tipo: e.target.value as MetaTipo }))}
                >
                  <option value="ELEITORES">Cadastro de Eleitores</option>
                  <option value="PERSONALIZADA">Personalizada</option>
                </select>
              </div>

              <div className="gp-field">
                <label>Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="ATIVA">ATIVA</option>
                  <option value="PAUSADA">PAUSADA</option>
                  <option value="CONCLUIDA">CONCLUIDA</option>
                  <option value="CANCELADA">CANCELADA</option>
                </select>
              </div>

              <div className="gp-field">
                <label>Meta Valor</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.meta_valor}
                  onChange={(e) => setForm((prev) => ({ ...prev, meta_valor: e.target.value }))}
                  required
                />
              </div>

              <div className="gp-field">
                <label>Realizado Inicial</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.realizado_valor}
                  onChange={(e) => setForm((prev) => ({ ...prev, realizado_valor: e.target.value }))}
                />
              </div>

              <div className="gp-field">
                <label>Data Início</label>
                <input
                  type="date"
                  value={form.data_inicio}
                  onChange={(e) => setForm((prev) => ({ ...prev, data_inicio: e.target.value }))}
                  required
                />
              </div>

              <div className="gp-field">
                <label>Data Fim</label>
                <input
                  type="date"
                  value={form.data_fim}
                  onChange={(e) => setForm((prev) => ({ ...prev, data_fim: e.target.value }))}
                />
              </div>

              <div className="gp-field">
                <label>Nível de Acesso</label>
                <select
                  value={form.access_level}
                  onChange={(e) => setForm((prev) => ({ ...prev, access_level: e.target.value as AccessLevel }))}
                >
                  <option value="PUBLIC">Público</option>
                  <option value="RESTRICTED">Restrito</option>
                </select>
              </div>

              <div className="gp-field">
                <label>Pasta Responsável</label>
                {isSuperior ? (
                  <select
                    value={form.pasta_responsavel}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, pasta_responsavel: e.target.value }))
                    }
                  >
                    {availableFolders.map((folder) => (
                      <option key={folder} value={folder}>
                        {folder}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input value={coordinatorFolder || ""} disabled readOnly />
                )}
                {!isSuperior && (
                  <small className="gp-field-hint">
                    Pasta definida automaticamente pela sua role de coordenação.
                  </small>
                )}
              </div>

              <div className="gp-field">
                <label>Publicação Operacional</label>
                <label className="gp-checkbox">
                  <input
                    type="checkbox"
                    checked={form.publicarNaAgenda}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, publicarNaAgenda: e.target.checked }))
                    }
                  />
                  <span>Publicar também na Agenda</span>
                </label>
              </div>

              {form.publicarNaAgenda && (
                <>
                  <div className="gp-field gp-field--full">
                    <label>Título da Agenda</label>
                    <input
                      value={form.agenda_titulo}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, agenda_titulo: e.target.value }))
                      }
                      placeholder="Se vazio, o sistema usará o título da meta"
                    />
                  </div>

                  <div className="gp-field gp-field--full">
                    <label>Descrição da Agenda</label>
                    <textarea
                      value={form.agenda_descricao}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, agenda_descricao: e.target.value }))
                      }
                      placeholder="Se vazio, o sistema usará a descrição da meta"
                      rows={4}
                    />
                  </div>

                  <div className="gp-field gp-field--full">
                    <label>Anexo vinculado à Agenda</label>
                    <input
                      type="file"
                      accept=".pdf,image/*,video/mp4"
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, anexo: e.target.files?.[0] ?? null }))
                      }
                    />
                    <small className="gp-field-hint">
                      O arquivo não é anexado diretamente na meta. Ele será vinculado ao item da Agenda,
                      conforme a regra oficial do projeto.
                    </small>
                  </div>
                </>
              )}

              <div className="gp-form-actions gp-field--full">
                <button type="submit" className="gp-btn gp-btn--primary" disabled={saving}>
                  {saving ? "Salvando..." : "Criar Meta"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="gp-section">
          <div className="gp-section-head">
            <h2>Metas Consolidadas</h2>
            <p>Leitura operacional das metas cadastradas e seu semáforo de execução.</p>
            {canDeleteConsciously && (
              <p className="gp-governance-note">
                Delete consciente liberado para superiores. A ação registra motivo, usuário e data no banco.
              </p>
            )}
          </div>

          {loading ? (
            <div className="gp-empty">Carregando metas...</div>
          ) : metas.length === 0 ? (
            <div className="gp-empty">Nenhuma meta cadastrada até o momento.</div>
          ) : (
            <div className="gp-cards">
              {metas.map((m) => {
                const tone = semaforoTone(m.semaforo);
                const access = accessTone(m.access_level);
                const percent = Math.max(0, Math.min(Number(m.percentual_execucao || 0), 100));

                return (
                  <div key={m.id} className="gp-meta-card">
                    <div className="gp-meta-card-top">
                      <div>
                        <h3>{m.titulo}</h3>
                        <p>{m.descricao || "Sem descrição informada."}</p>
                      </div>

                      <div className="gp-meta-pills">
                        <span
                          className="gp-pill"
                          style={{ borderColor: access.border, background: access.bg, color: access.color }}
                        >
                          {access.label}
                        </span>
                        <span className="gp-pill">{m.pasta_responsavel || "-"}</span>
                        <span
                          className="gp-pill"
                          style={{ borderColor: tone.border, background: tone.bg, color: tone.color }}
                        >
                          {m.semaforo || "-"}
                        </span>
                      </div>
                    </div>

                    <div className="gp-meta-grid">
                      <div>
                        <span className="gp-meta-label">Tipo</span>
                        <strong>{m.tipo || "-"}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Status</span>
                        <strong>{m.status || "-"}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Pasta</span>
                        <strong>{m.pasta_responsavel || "-"}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Meta</span>
                        <strong>{fmtNumber(m.meta_valor)}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Realizado</span>
                        <strong>{fmtNumber(m.realizado_valor)}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Execução</span>
                        <strong>{fmtPercent(m.percentual_execucao)}%</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Início</span>
                        <strong>{fmtDate(m.data_inicio)}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Fim</span>
                        <strong>{fmtDate(m.data_fim)}</strong>
                      </div>
                      <div>
                        <span className="gp-meta-label">Criado em</span>
                        <strong>{fmtDate(m.created_at)}</strong>
                      </div>
                    </div>

                    <div className="gp-progress">
                      <div className="gp-progress-bar" style={{ width: `${percent}%` }} />
                    </div>

                    {(m.agenda_id || canDeleteConsciously) && (
                      <div className="gp-meta-actions">
                        {m.agenda_id && (
                          <button
                            type="button"
                            className="gp-btn gp-btn--primary"
                            onClick={() => navigate(`/agenda?agenda_id=${m.agenda_id}`)}
                          >
                            Acessar Execução
                          </button>
                        )}

                        {canDeleteConsciously && (
                          <button
                            type="button"
                            className="gp-btn gp-btn--danger"
                            onClick={() => {
                              setDeleteTarget(m);
                              setDeleteReason("");
                              setError(null);
                              setSuccessMsg(null);
                            }}
                            disabled={deletingId === m.id}
                          >
                            Delete Consciente
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {deleteTarget && (
        <div className="gp-modal-backdrop" role="dialog" aria-modal="true">
          <div className="gp-modal">
            <div className="gp-modal-head">
              <div>
                <h2>Delete Consciente</h2>
                <p>Esta ação remove a meta da operação viva, sem executar delete físico.</p>
              </div>
              <button
                type="button"
                className="gp-modal-close"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteReason("");
                }}
                disabled={Boolean(deletingId)}
              >
                ×
              </button>
            </div>

            <div className="gp-modal-body">
              <div className="gp-delete-target">
                <span>Meta selecionada</span>
                <strong>{deleteTarget.titulo}</strong>
              </div>

              <label className="gp-field">
                <span>Motivo obrigatório</span>
                <textarea
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  rows={4}
                  placeholder="Ex.: meta vencida, teste operacional, item duplicado ou comando sem utilidade atual."
                />
              </label>
            </div>

            <div className="gp-modal-actions">
              <button
                type="button"
                className="gp-btn gp-btn--ghost"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteReason("");
                }}
                disabled={Boolean(deletingId)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="gp-btn gp-btn--danger"
                onClick={handleDeleteMetaConsciente}
                disabled={Boolean(deletingId) || deleteReason.trim().length < 5}
              >
                {deletingId ? "Removendo..." : "Confirmar Delete Consciente"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .gp-metas-page {
          min-height: 100vh;
          padding: 26px;
          background:
            radial-gradient(circle at top center, rgba(212,175,55,0.12), transparent 28%),
            linear-gradient(180deg, #0b1f2a 0%, #081821 100%);
          color: rgba(255,255,255,0.92);
        }

        .gp-metas-shell {
          max-width: 1400px;
          margin: 0 auto;
        }

        .gp-metas-hero {
          display: flex;
          justify-content: space-between;
          gap: 18px;
          align-items: flex-start;
          flex-wrap: wrap;
          margin-bottom: 20px;
          padding: 24px;
          border-radius: 24px;
          border: 1px solid rgba(212,175,55,0.24);
          background: rgba(0,0,0,0.24);
          box-shadow: 0 18px 50px rgba(0,0,0,0.30);
        }

        .gp-metas-eyebrow {
          color: rgba(212,175,55,0.72);
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.4px;
        }

        .gp-metas-title {
          margin: 8px 0 0;
          font-size: 40px;
          font-weight: 900;
          color: #d4af37;
        }

        .gp-metas-subtitle {
          margin: 12px 0 0;
          max-width: 760px;
          color: rgba(212,175,55,0.78);
          line-height: 1.6;
        }

        .gp-metas-actions {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .gp-section {
          margin-bottom: 20px;
          border-radius: 24px;
          border: 1px solid rgba(212,175,55,0.18);
          background: rgba(0,0,0,0.22);
          box-shadow: 0 16px 50px rgba(0,0,0,0.26);
          padding: 22px;
        }

        .gp-section-head {
          margin-bottom: 16px;
        }

        .gp-section-head h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 900;
          color: #f4e5a6;
        }

        .gp-section-head p {
          margin: 6px 0 0;
          color: rgba(212,175,55,0.72);
          font-size: 13px;
        }

        .gp-alert {
          margin-bottom: 16px;
          border-radius: 16px;
          padding: 14px 16px;
          font-weight: 700;
        }

        .gp-alert--error {
          border: 1px solid rgba(255,92,92,0.34);
          background: rgba(255,92,92,0.10);
          color: #ffb3b3;
        }

        .gp-alert--success {
          border: 1px solid rgba(54,179,126,0.34);
          background: rgba(54,179,126,0.10);
          color: #9df1c6;
        }

        .gp-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .gp-kpi-card {
          min-height: 120px;
          border-radius: 18px;
          border: 1px solid rgba(212,175,55,0.22);
          background: rgba(255,255,255,0.02);
          padding: 18px;
        }

        .gp-kpi-label {
          color: rgba(212,175,55,0.70);
          font-size: 12px;
          font-weight: 700;
        }

        .gp-kpi-value {
          margin-top: 12px;
          font-size: 34px;
          font-weight: 900;
          color: rgba(255,255,255,0.96);
        }

        .gp-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .gp-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .gp-field--full {
          grid-column: 1 / -1;
        }

        .gp-field label,
        .gp-field span {
          font-size: 12px;
          font-weight: 800;
          color: rgba(212,175,55,0.78);
        }

        .gp-field input,
        .gp-field textarea,
        .gp-field select {
          width: 100%;
          min-height: 46px;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid rgba(212,175,55,0.22);
          background: rgba(255,255,255,0.03);
          color: rgba(255,255,255,0.94);
          outline: none;
        }

        .gp-field input:disabled {
          opacity: 0.86;
          cursor: not-allowed;
        }

        .gp-field textarea {
          min-height: 110px;
          resize: vertical;
        }

        .gp-field-hint {
          color: rgba(212,175,55,0.68);
          font-size: 12px;
          line-height: 1.5;
        }

        .gp-checkbox {
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 46px;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid rgba(212,175,55,0.22);
          background: rgba(255,255,255,0.03);
          color: rgba(255,255,255,0.94);
        }

        .gp-checkbox input {
          width: 18px;
          height: 18px;
          min-height: unset;
          padding: 0;
          margin: 0;
        }

        .gp-checkbox span {
          font-size: 13px;
          font-weight: 700;
          color: rgba(255,255,255,0.92);
        }

        .gp-form-actions {
          display: flex;
          justify-content: flex-start;
          margin-top: 4px;
        }

        .gp-btn {
          min-height: 46px;
          padding: 0 16px;
          border-radius: 12px;
          font-weight: 800;
          font-size: 13px;
          cursor: pointer;
          transition: 0.18s ease;
        }

        .gp-btn--ghost {
          border: 1px solid rgba(212,175,55,0.32);
          background: rgba(255,255,255,0.02);
          color: #d4af37;
        }

        .gp-btn--ghost:hover {
          border-color: rgba(212,175,55,0.54);
          background: rgba(212,175,55,0.08);
        }

        .gp-btn--primary {
          border: 1px solid rgba(212,175,55,0.85);
          background: transparent;
          color: #d4af37;
        }

        .gp-btn--primary:hover {
          background: #d4af37;
          color: #081821;
        }

        .gp-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .gp-empty {
          border-radius: 16px;
          border: 1px dashed rgba(212,175,55,0.22);
          padding: 18px;
          color: rgba(255,255,255,0.62);
          font-size: 13px;
        }

        .gp-cards {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .gp-meta-card {
          border-radius: 20px;
          border: 1px solid rgba(212,175,55,0.18);
          background: rgba(255,255,255,0.02);
          padding: 18px;
        }

        .gp-meta-card-top {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          align-items: flex-start;
          margin-bottom: 16px;
        }

        .gp-meta-card-top h3 {
          margin: 0;
          font-size: 19px;
          color: #f5f7fa;
          font-weight: 900;
        }

        .gp-meta-card-top p {
          margin: 8px 0 0;
          color: rgba(255,255,255,0.68);
          line-height: 1.55;
        }

        .gp-meta-pills {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .gp-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 30px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid rgba(212,175,55,0.24);
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 0.2px;
          white-space: nowrap;
        }

        .gp-meta-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }

        .gp-meta-grid > div {
          border-radius: 14px;
          border: 1px solid rgba(212,175,55,0.12);
          background: rgba(255,255,255,0.02);
          padding: 12px;
        }

        .gp-meta-label {
          display: block;
          margin-bottom: 8px;
          color: rgba(212,175,55,0.72);
          font-size: 11px;
          font-weight: 800;
        }

        .gp-meta-grid strong {
          color: rgba(255,255,255,0.94);
          font-size: 14px;
        }

        .gp-progress {
          margin-top: 16px;
          width: 100%;
          height: 10px;
          border-radius: 999px;
          background: rgba(255,255,255,0.08);
          overflow: hidden;
        }

        .gp-progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #d4af37 0%, #f2d06b 100%);
          border-radius: 999px;
        }

        .gp-governance-note {
          margin-top: 8px !important;
          color: rgba(157,241,198,0.82) !important;
        }

        .gp-meta-actions {
          display: flex;
          justify-content: flex-end;
          margin-top: 16px;
        }

        .gp-btn--danger {
          border: 1px solid rgba(255,92,92,0.46);
          background: rgba(255,92,92,0.08);
          color: #ffb3b3;
        }

        .gp-btn--danger:hover {
          background: rgba(255,92,92,0.18);
          border-color: rgba(255,92,92,0.72);
          color: #ffffff;
        }

        .gp-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 80;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(0,0,0,0.72);
          backdrop-filter: blur(8px);
        }

        .gp-modal {
          width: min(620px, 100%);
          border-radius: 24px;
          border: 1px solid rgba(212,175,55,0.26);
          background: linear-gradient(180deg, #0b1f2a 0%, #07151d 100%);
          box-shadow: 0 28px 90px rgba(0,0,0,0.62);
          padding: 22px;
        }

        .gp-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 16px;
        }

        .gp-modal-head h2 {
          margin: 0;
          color: #f4e5a6;
          font-size: 24px;
          font-weight: 900;
        }

        .gp-modal-head p {
          margin: 8px 0 0;
          color: rgba(255,255,255,0.68);
          line-height: 1.5;
        }

        .gp-modal-close {
          width: 38px;
          height: 38px;
          border-radius: 999px;
          border: 1px solid rgba(212,175,55,0.28);
          background: rgba(255,255,255,0.03);
          color: #d4af37;
          font-size: 24px;
          cursor: pointer;
        }

        .gp-modal-body {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .gp-delete-target {
          border-radius: 16px;
          border: 1px solid rgba(212,175,55,0.18);
          background: rgba(255,255,255,0.03);
          padding: 14px;
        }

        .gp-delete-target span {
          display: block;
          margin-bottom: 6px;
          color: rgba(212,175,55,0.72);
          font-size: 12px;
          font-weight: 800;
        }

        .gp-delete-target strong {
          color: rgba(255,255,255,0.94);
        }

        .gp-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          flex-wrap: wrap;
          margin-top: 18px;
        }

        @media (max-width: 980px) {
          .gp-kpi-grid,
          .gp-meta-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .gp-form-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 720px) {
          .gp-metas-page {
            padding: 16px;
          }

          .gp-metas-hero,
          .gp-section {
            padding: 18px;
          }

          .gp-kpi-grid,
          .gp-meta-grid {
            grid-template-columns: 1fr;
          }

          .gp-metas-title {
            font-size: 32px;
          }

          .gp-meta-card-top {
            flex-direction: column;
          }

          .gp-meta-pills {
            justify-content: flex-start;
          }
        }
      `}</style>
    </div>
  );
}
