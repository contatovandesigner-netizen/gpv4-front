import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type RoleRow = { role: string; status: string };

type ComunicadoRow = {
  id: string;
  title: string;
  content: string | null;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
  applicable_from: string | null;
  applicable_until: string | null;
  archived_at: string | null;
  archived_by: string | null;
};

type MetricComunicadoEngagement = {
  total_eventos: number | null;
  total_comunicados_engajados: number | null;
  usuarios_auth_engajados: number | null;
  usuarios_publicos_engajados: number | null;
  total_opened: number | null;
  total_read: number | null;
  total_confirmed: number | null;
  total_downloaded: number | null;
};

type InteligenciaSuperiorRow = {
  usuario_id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  status: string | null;
  cargo_atual: string | null;
  role_atual: string | null;
  pontos: number | null;
  total_interacoes_brutas: number | null;
  ultima_interacao: string | null;
  status_operacional: string | null;
  prioridade_reuniao: number | null;
};

type UploadedMaterial = {
  id: string;
  title: string | null;
  description: string | null;
  file_type: string | null;
  storage_path: string;
  is_public?: boolean | null;
  is_coord_only?: boolean | null;
  created_at?: string | null;
};

type RpcPublishResult = {
  success?: boolean;
  comunicado_id?: string;
  agenda_id?: string | null;
  published_to_agenda?: boolean;
  linked_materials?: number;
  agenda_assets_created?: number;
  rule?: string;
};


type FormState = {
  id?: string;
  title: string;
  content: string;
  is_public: boolean;
  applicable_from: string;
  applicable_until: string;
  publish_to_agenda: boolean;
  agenda_title: string;
  agenda_description: string;
  agenda_access_level: "PUBLIC" | "RESTRICTED";
  agenda_start_at: string;
  agenda_end_at: string;
};

const EMPTY_FORM: FormState = {
  title: "",
  content: "",
  is_public: true,
  applicable_from: "",
  applicable_until: "",
  publish_to_agenda: false,
  agenda_title: "",
  agenda_description: "",
  agenda_access_level: "PUBLIC",
  agenda_start_at: "",
  agenda_end_at: "",
};

const MAX_FILES_PER_UPLOAD = 10;
const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ALLOWED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "webp", "mp4", "mov", "doc", "docx", "xls", "xlsx", "ppt", "pptx"] as const;
const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_EXTENSIONS);

const STATUS_FILTERS = [
  { value: "ALL", label: "Todos" },
  { value: "NEVER_ENGAGED", label: "Nunca engajou" },
  { value: "INACTIVE", label: "Inativo" },
  { value: "LOW_ENGAGEMENT", label: "Pouco engajado" },
  { value: "PASSIVE_CONSUMER", label: "Consumidor passivo" },
  { value: "MODERATE", label: "Moderado" },
  { value: "ACTIVE", label: "Engajado" },
  { value: "HIGH_ENGAGEMENT", label: "Alto engajamento" },
  { value: "NEW_USER_GRACE", label: "Novo / carência" },
] as const;

const COMUNICADO_INTELLIGENCE_ROLES = new Set(["CIO", "CIO_ADJ", "COORD_GERAL", "COORDENADOR_DE_COMUNICACAO"]);

function normRole(s: string) {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
}

function displayRole(s?: string | null) {
  return (s || "—").replaceAll("_", " ");
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

function n(value?: number | null) {
  return Number(value || 0).toString();
}

function whatsappHref(phone?: string | null) {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${normalized}`;
}

function toISOOrNull(dtLocal: string): string | null {
  if (!dtLocal) return null;
  const d = new Date(dtLocal);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function extFromName(name: string) {
  const idx = name.lastIndexOf(".");
  if (idx <= 0) return "";
  return name.slice(idx + 1).toLowerCase();
}

function sanitizePathSegment(s: string) {
  return (s || "")
    .trim()
    .replace(/[^\w.\-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function validateFiles(files: File[]) {
  const validFiles: File[] = [];
  const errors: string[] = [];

  if (files.length > MAX_FILES_PER_UPLOAD) {
    errors.push(`Máximo de ${MAX_FILES_PER_UPLOAD} arquivos por envio.`);
  }

  for (const file of files.slice(0, MAX_FILES_PER_UPLOAD)) {
    const ext = extFromName(file.name);

    if (!ext || !ALLOWED_EXTENSION_SET.has(ext)) {
      errors.push(`Arquivo "${file.name}" bloqueado: extensão não permitida. Permitidos: ${ALLOWED_EXTENSIONS.join(", ")}.`);
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push(`Arquivo "${file.name}" bloqueado: tamanho ${formatBytes(file.size)} acima do limite de ${MAX_FILE_SIZE_MB} MB.`);
      continue;
    }

    validFiles.push(file);
  }

  return { validFiles, errors };
}

function getFileKind(fileName: string, fileType?: string | null) {
  const ext = extFromName(fileName || "");
  const mime = (fileType || "").toLowerCase();
  if (mime.includes("pdf") || ext === "pdf") return "PDF";
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext)) return "IMAGEM";
  if (mime.startsWith("video/") || ["mp4", "mov"].includes(ext)) return "VÍDEO";
  if (["doc", "docx"].includes(ext)) return "DOCUMENTO";
  if (["xls", "xlsx"].includes(ext)) return "PLANILHA";
  if (["ppt", "pptx"].includes(ext)) return "APRESENTAÇÃO";
  return "ARQUIVO";
}

function getFileKindIcon(fileName: string, fileType?: string | null) {
  const kind = getFileKind(fileName, fileType);
  if (kind === "PDF") return "📕";
  if (kind === "IMAGEM") return "🖼️";
  if (kind === "VÍDEO") return "🎬";
  if (kind === "DOCUMENTO") return "📄";
  if (kind === "PLANILHA") return "📊";
  if (kind === "APRESENTAÇÃO") return "🖥️";
  return "📎";
}

function statusLabel(status?: string | null) {
  switch (status) {
    case "NEVER_ENGAGED":
      return "Nunca engajou";
    case "INACTIVE":
      return "Inativo";
    case "LOW_ENGAGEMENT":
      return "Pouco engajado";
    case "PASSIVE_CONSUMER":
      return "Consumidor passivo";
    case "MODERATE":
      return "Moderado";
    case "ACTIVE":
      return "Engajado";
    case "HIGH_ENGAGEMENT":
      return "Alto engajamento";
    case "NEW_USER_GRACE":
      return "Novo / carência";
    default:
      return status || "—";
  }
}

function statusBadgeStyle(status?: string | null): CSSProperties {
  const base: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    padding: "6px 10px",
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: "0.03em",
    border: "1px solid rgba(255,255,255,0.12)",
    whiteSpace: "nowrap",
  };

  if (status === "ACTIVE" || status === "HIGH_ENGAGEMENT") {
    return { ...base, color: "#9be7bf", background: "rgba(42,136,84,0.18)", borderColor: "rgba(91,191,130,0.26)" };
  }

  if (status === "MODERATE" || status === "NEW_USER_GRACE") {
    return { ...base, color: "#ffd58a", background: "rgba(160,115,19,0.18)", borderColor: "rgba(211,160,40,0.26)" };
  }

  if (status === "LOW_ENGAGEMENT" || status === "PASSIVE_CONSUMER") {
    return { ...base, color: "#ffbf7a", background: "rgba(180,92,20,0.18)", borderColor: "rgba(255,170,92,0.24)" };
  }

  return { ...base, color: "#ff9b9b", background: "rgba(145,32,32,0.18)", borderColor: "rgba(255,120,120,0.24)" };
}

const UI = {
  container: {
    maxWidth: 1220,
    margin: "0 auto",
    padding: "28px 24px 40px",
  } as CSSProperties,
  pageShell: {
    display: "grid",
    gap: 20,
  } as CSSProperties,
  heroCard: {
    background: "linear-gradient(180deg, rgba(5,24,20,0.92) 0%, rgba(4,18,15,0.94) 100%)",
    border: "1px solid rgba(211,160,40,0.16)",
    borderRadius: 28,
    padding: 24,
    boxShadow: "0 18px 48px rgba(0,0,0,0.28)",
  } as CSSProperties,
  sectionCard: {
    background: "linear-gradient(180deg, rgba(5,24,20,0.86) 0%, rgba(4,18,15,0.9) 100%)",
    border: "1px solid rgba(211,160,40,0.14)",
    borderRadius: 24,
    padding: 22,
    boxShadow: "0 14px 34px rgba(0,0,0,0.20)",
  } as CSSProperties,
  softCard: {
    background: "rgba(4, 18, 15, 0.56)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 20,
    padding: 18,
  } as CSSProperties,
  title: {
    margin: 0,
    fontSize: "clamp(2.1rem, 4vw, 3rem)",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.02em",
    color: "#d3a028",
  } as CSSProperties,
  eyebrow: {
    color: "#d3a028",
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    opacity: 0.92,
  } as CSSProperties,
  subtitle: {
    margin: 0,
    color: "rgba(242,242,242,0.82)",
    fontSize: 16,
    lineHeight: 1.55,
    maxWidth: 860,
  } as CSSProperties,
  statCard: {
    background: "rgba(4,18,15,0.52)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 18,
    padding: "14px 16px",
    minHeight: 86,
    display: "grid",
    alignContent: "space-between",
  } as CSSProperties,
  statLabel: {
    color: "rgba(242,242,242,0.72)",
    fontSize: 12,
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  } as CSSProperties,
  statValue: {
    color: "#f2f2f2",
    fontSize: 26,
    fontWeight: 900,
    lineHeight: 1,
  } as CSSProperties,
  input: {
    width: "100%",
    boxSizing: "border-box",
    borderRadius: 14,
    border: "1px solid rgba(211,160,40,0.18)",
    background: "rgba(0,0,0,0.22)",
    color: "#f2f2f2",
    padding: "12px 13px",
    outline: "none",
  } as CSSProperties,
  label: {
    color: "rgba(242,242,242,0.72)",
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    display: "grid",
    gap: 8,
  } as CSSProperties,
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
  } as CSSProperties,
};

function getPermissionBadgeStyle(enabled: boolean): CSSProperties {
  if (enabled) {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#ffd58a",
    background: "rgba(160, 115, 19, 0.16)",
    borderColor: "rgba(211,160,40,0.24)",
  };
}

export default function Comunicados() {
  const navigate = useNavigate();

  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [comunicados, setComunicados] = useState<ComunicadoRow[]>([]);
  const [metrics, setMetrics] = useState<MetricComunicadoEngagement | null>(null);
  const [intel, setIntel] = useState<InteligenciaSuperiorRow[]>([]);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [uploadedMaterials, setUploadedMaterials] = useState<UploadedMaterial[]>([]);
  const [comunicadoMaterials, setComunicadoMaterials] = useState<Record<string, UploadedMaterial[]>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  const roleSet = useMemo(() => new Set(roles.map(normRole)), [roles]);

  const hasActiveIndicationRole = useMemo(() => roles.length > 0, [roles]);

  const canReadRestricted = useMemo(() => {
    // Regra oficial: comunicado restrito é visível para qualquer usuário já indicado
    // e ativado no sistema, ou seja, com pelo menos uma role ACTIVE em role_assignments.
    // A restrição de publicação/gestão continua limitada aos superiores e Comunicação.
    return hasActiveIndicationRole;
  }, [hasActiveIndicationRole]);

  const canPost = useMemo(() => {
    return (
      roleSet.has("CIO") ||
      roleSet.has("CIO_ADJ") ||
      roleSet.has("COORD_GERAL") ||
      roleSet.has("COORDENADOR_DE_COMUNICACAO")
    );
  }, [roleSet]);

  const canAccessOperationalIntelligence = useMemo(
    () => roles.some((role) => COMUNICADO_INTELLIGENCE_ROLES.has(normRole(role))),
    [roles],
  );

  const canDeleteConscious = useMemo(() => {
    return (
      roleSet.has("CIO") ||
      roleSet.has("CIO_ADJ") ||
      roleSet.has("COORD_GERAL") ||
      roleSet.has("COORDENADOR_DE_COMUNICACAO")
    );
  }, [roleSet]);

  const filteredIntel = useMemo(() => {
    const q = search.trim().toLowerCase();

    return intel
      .filter((item) => {
        if (statusFilter !== "ALL" && item.status_operacional !== statusFilter) return false;

        if (!q) return true;

        return (
          (item.full_name || "").toLowerCase().includes(q) ||
          (item.email || "").toLowerCase().includes(q) ||
          (item.phone || "").toLowerCase().includes(q) ||
          (item.role_atual || "").toLowerCase().includes(q) ||
          (item.cargo_atual || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const pa = Number(a.prioridade_reuniao || 99);
        const pb = Number(b.prioridade_reuniao || 99);
        if (pa !== pb) return pa - pb;
        return Number(a.pontos || 0) - Number(b.pontos || 0);
      });
  }, [intel, search, statusFilter]);

  const statusCounts = useMemo(() => {
    return intel.reduce<Record<string, number>>((acc, item) => {
      const key = item.status_operacional || "UNKNOWN";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }, [intel]);

  async function loadAll() {
    setLoading(true);
    setMessage("");

    const { data: auth } = await supabase.auth.getSession();
    const session = auth?.session;

    if (!session) {
      navigate("/login");
      return;
    }

    let loadedRoles: string[] = [];
    const { data: roleData, error: roleError } = await supabase
      .from("role_assignments")
      .select("role,status")
      .eq("user_id", session.user.id)
      .eq("status", "ACTIVE");

    if (roleError) {
      console.error("Comunicados: erro ao carregar roles", roleError);
      setRoles([]);
    } else {
      loadedRoles = ((roleData as RoleRow[] | null) || []).map((x) => x.role).filter(Boolean);
      setRoles(loadedRoles);
    }

    const canLoadIntelligence = loadedRoles.some((role) =>
      COMUNICADO_INTELLIGENCE_ROLES.has(normRole(role)),
    );

    const [comunicadosResult, metricsResult, intelResult] = await Promise.all([
      supabase
        .from("gp_comunicados")
        .select("id,title,content,is_public,created_by,created_at,applicable_from,applicable_until,archived_at,archived_by")
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(50),
      canLoadIntelligence
        ? supabase.from("v_metric_comunicado_engagement_autorizada_v1").select("*").maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      canLoadIntelligence
        ? supabase
            .from("v_comunicado_inteligencia_autorizada_v1")
            .select("usuario_id,full_name,phone,email,status,cargo_atual,role_atual,pontos,total_interacoes_brutas,ultima_interacao,status_operacional,prioridade_reuniao")
            .order("prioridade_reuniao", { ascending: true })
            .order("pontos", { ascending: true })
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (comunicadosResult.error) {
      console.error("Comunicados: erro ao carregar comunicados", comunicadosResult.error);
      setMessage("Não foi possível carregar os comunicados.");
      setComunicadoMaterials({});
    } else {
      const comunicadoRows = (comunicadosResult.data || []) as ComunicadoRow[];
      setComunicados(comunicadoRows);
      await loadComunicadoMaterials(comunicadoRows.map((item) => item.id));
    }

    if (metricsResult.error) {
      console.error("Comunicados: erro ao carregar métricas", metricsResult.error);
    } else {
      setMetrics((metricsResult.data || null) as MetricComunicadoEngagement | null);
    }

    if (intelResult.error) {
      console.error("Comunicados: erro ao carregar inteligência", intelResult.error);
    } else {
      setIntel((intelResult.data || []) as InteligenciaSuperiorRow[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    let mounted = true;

    async function run() {
      await loadAll();
      if (!mounted) return;
    }

    run();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  function resetPublicationState() {
    setForm(EMPTY_FORM);
    setNewFiles([]);
    setUploadedMaterials([]);
    setUploadMsg("");
  }

  async function ensureAuthenticatedSession() {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData?.session;

    if (!session?.user?.id) {
      navigate("/login");
      throw new Error("Sessão inválida: faça login novamente para publicar comunicados.");
    }

    return session.user.id;
  }

  async function uploadFilesToMaterials(files: File[], isPublic: boolean): Promise<UploadedMaterial[]> {
    if (!files.length) return uploadedMaterials;

    const userId = await ensureAuthenticatedSession();
    const { validFiles, errors } = validateFiles(files);

    if (errors.length > 0) {
      throw new Error(errors.join(" "));
    }

    if (!validFiles.length) return uploadedMaterials;

    setUploading(true);
    setUploadMsg("Enviando anexos...");

    const created: UploadedMaterial[] = [];

    try {
      for (const f of validFiles) {
        const cleanName = sanitizePathSegment(f.name) || "arquivo";
        const ext = extFromName(cleanName) || extFromName(f.name);
        const safeName = ext ? cleanName.replace(/\.[^/.]+$/, `.${ext}`) : cleanName;
        const storagePath = `comunicados/${userId}/${Date.now()}_${safeName}`;

        const { error: uploadError } = await supabase.storage.from("gp-materials").upload(storagePath, f, {
          upsert: false,
          contentType: f.type || "application/octet-stream",
        });

        if (uploadError) {
          throw new Error(`Falha no upload (${f.name}): ${uploadError.message}`);
        }

        const materialPayload = {
          title: f.name,
          description: form.title.trim() || "Anexo de comunicado",
          file_type: f.type || "application/octet-stream",
          storage_path: storagePath,
          is_public: isPublic,
          is_coord_only: !isPublic,
        };

        const { data: materialData, error: materialError } = await supabase
          .schema("gp")
          .from("gp_materials")
          .insert(materialPayload)
          .select("id,title,description,file_type,storage_path,is_public,is_coord_only,created_at")
          .single();

        if (materialError) {
          throw new Error(`Upload realizado, mas falhou ao registrar material (${f.name}): ${materialError.message}`);
        }

        created.push(materialData as UploadedMaterial);
      }

      const merged = [...uploadedMaterials, ...created];
      setUploadedMaterials(merged);
      setNewFiles([]);
      setUploadMsg(`${created.length} anexo(s) enviado(s) e registrado(s) com sucesso.`);
      return merged;
    } finally {
      setUploading(false);
    }
  }

  async function loadComunicadoMaterials(comunicadoIds: string[]) {
    if (!comunicadoIds.length) {
      setComunicadoMaterials({});
      return;
    }

    const { data: linksData, error: linksError } = await supabase
      .schema("gp")
      .from("gp_comunicado_materials")
      .select("comunicado_id,material_id")
      .in("comunicado_id", comunicadoIds);

    if (linksError) {
      console.error("Comunicados: erro ao carregar vínculos de anexos", linksError);
      setComunicadoMaterials({});
      return;
    }

    const links = ((linksData || []) as Array<{ comunicado_id: string; material_id: string }>)
      .filter((item) => item.comunicado_id && item.material_id);

    const materialIds = Array.from(new Set(links.map((item) => item.material_id)));

    if (!materialIds.length) {
      setComunicadoMaterials({});
      return;
    }

    const { data: materialsData, error: materialsError } = await supabase
      .schema("gp")
      .from("gp_materials")
      .select("id,title,description,file_type,storage_path,is_public,is_coord_only,created_at")
      .in("id", materialIds);

    if (materialsError) {
      console.error("Comunicados: erro ao carregar anexos", materialsError);
      setComunicadoMaterials({});
      return;
    }

    const materialsById = new Map(
      ((materialsData || []) as UploadedMaterial[]).map((material) => [material.id, material])
    );

    const grouped: Record<string, UploadedMaterial[]> = {};

    for (const link of links) {
      const material = materialsById.get(link.material_id);
      if (!material) continue;

      if (!grouped[link.comunicado_id]) grouped[link.comunicado_id] = [];
      grouped[link.comunicado_id].push(material);
    }

    setComunicadoMaterials(grouped);
  }

  async function downloadComunicadoMaterial(comunicadoId: string, material: UploadedMaterial) {
    if (!material.storage_path) {
      setMessage("Anexo sem caminho de armazenamento.");
      return;
    }

    const fileName = sanitizePathSegment(material.title || material.storage_path.split("/").pop() || "anexo");

    const { data, error } = await supabase.storage
      .from("gp-materials")
      .createSignedUrl(material.storage_path, 60 * 5, {
        download: fileName,
      });

    if (error || !data?.signedUrl) {
      console.error("Comunicados: erro ao gerar link de download", error);
      setMessage("Não foi possível gerar o link de download do anexo.");
      return;
    }

    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.download = fileName;
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();

    await registerReceiptOnce(comunicadoId, "DOWNLOADED");
  }

  async function saveComunicado() {
    if (!canPost) {
      setMessage("Seu perfil não tem permissão para publicar ou editar comunicados.");
      return;
    }

    if (!form.title.trim()) {
      setMessage("Informe o título do comunicado.");
      return;
    }

    if (form.publish_to_agenda && !form.agenda_access_level) {
      setMessage("Selecione a visibilidade da publicação na Agenda.");
      return;
    }

    setSaving(true);
    setMessage("");
    setUploadMsg("");

    try {
      await ensureAuthenticatedSession();

      const materialRows = await uploadFilesToMaterials(newFiles, form.is_public);
      const materialIds = materialRows.map((item) => item.id).filter(Boolean);

      const effectiveAgendaAccessLevel: "PUBLIC" | "RESTRICTED" = form.is_public
        ? form.agenda_access_level
        : "RESTRICTED";

      const { data, error } = await supabase.rpc("rpc_publish_comunicado_with_agenda", {
        p_comunicado_id: form.id || null,
        p_title: form.title.trim(),
        p_content: form.content.trim() || "",
        p_is_public: form.is_public,
        p_applicable_from: toISOOrNull(form.applicable_from),
        p_applicable_until: toISOOrNull(form.applicable_until),
        p_material_ids: materialIds,
        p_publish_to_agenda: form.publish_to_agenda,
        p_agenda_title: (form.agenda_title || form.title).trim(),
        p_agenda_description: (form.agenda_description || form.content).trim() || "",
        p_agenda_access_level: effectiveAgendaAccessLevel,
        p_agenda_start_at: toISOOrNull(form.agenda_start_at || form.applicable_from) || new Date().toISOString(),
        p_agenda_end_at: toISOOrNull(form.agenda_end_at || form.applicable_until),
        p_agenda_status: "ACTIVE",
        p_agenda_retention_mode: "DELETABLE",
        p_agenda_pasta: "COMUNICADOS",
        p_agenda_tipo: "COMUNICADO",
        p_agenda_cidade_id: null,
        p_agenda_pasta_id: null,
      });

      if (error) {
        console.error("Comunicados: erro ao publicar via RPC", error);
        setMessage(`Erro ao publicar comunicado via governança: ${error.message}`);
        return;
      }

      const rpcResult = data as RpcPublishResult | null;
      const agendaMsg = rpcResult?.published_to_agenda
        ? ` Publicado também na Agenda${rpcResult.agenda_id ? ` (${rpcResult.agenda_id})` : ""}.`
        : "";

      setMessage(`${form.id ? "Comunicado atualizado" : "Comunicado publicado"} com sucesso.${agendaMsg}`);
      resetPublicationState();
      await loadAll();
    } catch (err) {
      console.error("Comunicados: falha operacional", err);
      setMessage(err instanceof Error ? err.message : "Erro inesperado ao publicar comunicado.");
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function deleteComunicadoConsciente(id: string) {
    if (!canDeleteConscious) {
      setMessage("Somente CIO, CIO_ADJ, COORD_GERAL e COORDENADOR DE COMUNICACAO podem executar delete consciente.");
      return;
    }

    const ok = window.confirm(
      "DELETE CONSCIENTE\n\nEsta ação vai remover definitivamente o comunicado e seus anexos do banco. Os arquivos vinculados também serão removidos do storage.\n\nConfirmar exclusão definitiva?"
    );

    if (!ok) return;

    setSaving(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .schema("gp")
        .rpc("rpc_delete_comunicado_consciente", {
          p_comunicado_id: id,
        });

      if (error) {
        console.error("Comunicados: erro no delete consciente", error);
        setMessage(`Erro ao deletar comunicado via governança: ${error.message}`);
        return;
      }

      const storagePaths = Array.from(
        new Set(
          ((data || []) as Array<{ storage_path: string | null }>)
            .map((item) => item.storage_path)
            .filter((path): path is string => Boolean(path))
        )
      );

      if (storagePaths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from("gp-materials")
          .remove(storagePaths);

        if (storageError) {
          console.error("Comunicados: banco limpo, mas falhou remoção do storage", storageError);
          setMessage(
            `Comunicado removido do banco, mas houve falha ao remover arquivo(s) do storage: ${storageError.message}`
          );
          await loadAll();
          return;
        }
      }

      setMessage("Comunicado deletado definitivamente via governança. Banco e storage limpos.");
      await loadAll();
    } catch (err) {
      console.error("Comunicados: falha inesperada no delete consciente", err);
      setMessage(err instanceof Error ? err.message : "Erro inesperado ao deletar comunicado.");
    } finally {
      setSaving(false);
    }
  }

  async function registerReceiptOnce(comunicadoId: string, receiptType: "OPENED" | "READ" | "CONFIRMED" | "DOWNLOADED") {
    const { data: auth } = await supabase.auth.getSession();
    const session = auth?.session;

    if (!session) {
      navigate("/login");
      return;
    }

    const { data: existing, error: existingError } = await supabase
      .from("gp_comunicado_read_receipts")
      .select("id")
      .eq("comunicado_id", comunicadoId)
      .eq("user_id", session.user.id)
      .limit(1);

    if (existingError) {
      console.error("Comunicados: erro ao verificar recibo", existingError);
      setMessage("Não foi possível validar o engajamento.");
      return;
    }

    if (existing && existing.length > 0) {
      setMessage("Engajamento já registrado para este comunicado. Pontuação mantida em 1 ponto.");
      return;
    }

    const { error } = await supabase.from("gp_comunicado_read_receipts").insert({
      comunicado_id: comunicadoId,
      user_id: session.user.id,
      receipt_type: receiptType,
    });

    if (error) {
      console.error("Comunicados: erro ao registrar recibo", error);
      setMessage("Não foi possível registrar o engajamento.");
      return;
    }

    setMessage("Engajamento registrado: 1 comunicado = 1 ponto.");
    await loadAll();
  }

  function editComunicado(item: ComunicadoRow) {
    setForm({
      id: item.id,
      title: item.title || "",
      content: item.content || "",
      is_public: Boolean(item.is_public),
      applicable_from: item.applicable_from ? item.applicable_from.slice(0, 16) : "",
      applicable_until: item.applicable_until ? item.applicable_until.slice(0, 16) : "",
      publish_to_agenda: false,
      agenda_title: item.title || "",
      agenda_description: item.content || "",
      agenda_access_level: item.is_public ? "PUBLIC" : "RESTRICTED",
      agenda_start_at: item.applicable_from ? item.applicable_from.slice(0, 16) : "",
      agenda_end_at: item.applicable_until ? item.applicable_until.slice(0, 16) : "",
    });
    setNewFiles([]);
    setUploadedMaterials([]);
    setUploadMsg("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderResumoCard(label: string, value: string, helper?: string, key?: string) {
    return (
      <div key={key || label} style={UI.statCard}>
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
          <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ display: "grid", gap: 12 }}>
              <div style={UI.eyebrow}>Central de comunicação</div>
              <h1 style={UI.title}>Comunicados</h1>
              <p style={UI.subtitle}>
                Módulo oficial de comunicados do GPV4. Usa fonte soberana em <b>gp_comunicados</b>, anexos por infraestrutura
                compartilhada e integração opcional com a Agenda. Comunicados restritos ficam disponíveis para usuários com indicação ativa/role ACTIVE.
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button className="gp-btn" onClick={() => navigate(-1)}>
                Voltar
              </button>

              <button className="gp-btn" onClick={() => navigate("/dashboard")}>
                Dashboard
              </button>

              <button className="gp-btn" onClick={loadAll} disabled={loading}>
                Atualizar
              </button>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginTop: 18 }}>
            {renderResumoCard("Comunicados", n(comunicados.length), "ativos")}
            {renderResumoCard("Eventos", n(metrics?.total_eventos), "interações brutas")}
            {renderResumoCard("Usuários auth", n(metrics?.usuarios_auth_engajados), "engajados")}
            {renderResumoCard("Aberturas", n(metrics?.total_opened), "opened")}
            {renderResumoCard("Leituras", n(metrics?.total_read), "read")}
            {renderResumoCard("Downloads", n(metrics?.total_downloaded), "downloaded")}
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            <span style={getPermissionBadgeStyle(canReadRestricted)}>
              {canReadRestricted ? "Leitura restrita liberada para role ativa" : "Leitura restrita exige indicação ativa"}
            </span>
            <span style={getPermissionBadgeStyle(canPost)}>
              {canPost ? "Publicação liberada" : "Publicação bloqueada"}
            </span>
            <span style={getPermissionBadgeStyle(canDeleteConscious)}>
              {canDeleteConscious ? "Delete consciente liberado" : "Delete consciente bloqueado"}
            </span>
          </div>

          {message ? (
            <div style={{ marginTop: 14, color: "#ffd58a", fontWeight: 800, lineHeight: 1.5 }}>
              {message}
            </div>
          ) : null}
        </section>

        {canPost ? (
          <section style={UI.sectionCard}>
            <div style={{ display: "grid", gap: 14 }}>
              <div style={UI.eyebrow}>Publicação e edição</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
                {form.id ? "Editar comunicado" : "Novo comunicado"}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.8fr)", gap: 14 }}>
                <label style={UI.label}>
                  Título
                  <input
                    style={UI.input}
                    value={form.title}
                    onChange={(e) => setForm((old) => ({ ...old, title: e.target.value }))}
                    placeholder="Título do comunicado"
                  />
                </label>

                <label style={UI.label}>
                  Visibilidade
                  <select
                    style={UI.input}
                    value={form.is_public ? "PUBLIC" : "RESTRICTED"}
                    onChange={(e) => {
                      const visibility = e.target.value as "PUBLIC" | "RESTRICTED";
                      setForm((old) => ({
                        ...old,
                        is_public: visibility === "PUBLIC",
                        agenda_access_level: visibility,
                      }));
                    }}
                  >
                    <option value="PUBLIC">Público</option>
                    <option value="RESTRICTED">Restrito</option>
                  </select>
                </label>
              </div>

              <label style={UI.label}>
                Conteúdo
                <textarea
                  style={{ ...UI.input, minHeight: 130, resize: "vertical" }}
                  value={form.content}
                  onChange={(e) => setForm((old) => ({ ...old, content: e.target.value }))}
                  placeholder="Texto oficial do comunicado"
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                <label style={UI.label}>
                  Aplicável a partir de
                  <input
                    type="datetime-local"
                    style={UI.input}
                    value={form.applicable_from}
                    onChange={(e) => setForm((old) => ({ ...old, applicable_from: e.target.value }))}
                  />
                </label>

                <label style={UI.label}>
                  Aplicável até
                  <input
                    type="datetime-local"
                    style={UI.input}
                    value={form.applicable_until}
                    onChange={(e) => setForm((old) => ({ ...old, applicable_until: e.target.value }))}
                  />
                </label>
              </div>

              <div style={UI.softCard}>
                <div style={{ display: "grid", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <div style={{ color: "#d3a028", fontWeight: 900, fontSize: 16 }}>Anexos do comunicado</div>
                      <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 12 }}>
                        Permitidos: {ALLOWED_EXTENSIONS.join(", ")} • limite {MAX_FILE_SIZE_MB} MB por arquivo • máximo {MAX_FILES_PER_UPLOAD} arquivos.
                      </div>
                    </div>

                    <label className="gp-btn" style={{ cursor: uploading || saving ? "not-allowed" : "pointer", opacity: uploading || saving ? 0.7 : 1 }}>
                      {uploading ? "Enviando..." : "Selecionar anexos"}
                      <input
                        type="file"
                        multiple
                        disabled={uploading || saving}
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.mp4,.mov,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const files: File[] = e.target.files ? Array.from(e.target.files) : [];
                          const { validFiles, errors } = validateFiles(files);
                          if (errors.length > 0) setUploadMsg(errors.join(" "));
                          else if (validFiles.length > 0) setUploadMsg(`${validFiles.length} arquivo(s) selecionado(s). O upload será feito ao publicar.`);
                          setNewFiles(validFiles);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {uploadMsg ? <div style={{ color: "#ffd58a", fontWeight: 800, fontSize: 12 }}>{uploadMsg}</div> : null}

                  {newFiles.length === 0 && uploadedMaterials.length === 0 ? (
                    <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13 }}>Nenhum anexo selecionado.</div>
                  ) : null}

                  {newFiles.length > 0 ? (
                    <div style={{ display: "grid", gap: 8 }}>
                      {newFiles.map((file, index) => (
                        <div key={`${file.name}-${file.size}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(211,160,40,0.12)", background: "rgba(0,0,0,0.18)" }}>
                          <div style={{ color: "#f2f2f2", fontWeight: 800 }}>
                            {getFileKindIcon(file.name, file.type)} {file.name}
                          </div>
                          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                            <span style={{ color: "rgba(242,242,242,0.62)", fontSize: 12 }}>{getFileKind(file.name, file.type)} • {formatBytes(file.size)}</span>
                            <button className="gp-btn" type="button" disabled={saving || uploading} onClick={() => setNewFiles((old) => old.filter((_, i) => i !== index))}>
                              Remover
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {uploadedMaterials.length > 0 ? (
                    <div style={{ display: "grid", gap: 8 }}>
                      {uploadedMaterials.map((material) => (
                        <div key={material.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(91,191,130,0.16)", background: "rgba(42,136,84,0.10)" }}>
                          <div style={{ color: "#f2f2f2", fontWeight: 800 }}>
                            {getFileKindIcon(material.title || material.storage_path, material.file_type)} {material.title || material.storage_path}
                          </div>
                          <span style={{ color: "#9be7bf", fontSize: 12, fontWeight: 900 }}>ENVIADO</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div style={UI.softCard}>
                <label style={{ ...UI.label, display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={form.publish_to_agenda}
                    onChange={(e) =>
                      setForm((old) => ({
                        ...old,
                        publish_to_agenda: e.target.checked,
                        agenda_title: old.agenda_title || old.title,
                        agenda_description: old.agenda_description || old.content,
                        agenda_start_at: old.agenda_start_at || old.applicable_from,
                        agenda_end_at: old.agenda_end_at || old.applicable_until,
                        agenda_access_level: old.is_public ? "PUBLIC" : "RESTRICTED",
                      }))
                    }
                  />
                  PUBLICAR TAMBÉM NA AGENDA
                </label>

                {form.publish_to_agenda ? (
                  <div style={{ display: "grid", gap: 14, marginTop: 14 }}>
                    <p style={{ ...UI.subtitle, fontSize: 13 }}>
                      Use esta opção quando o comunicado também precisa aparecer na Agenda. Comunicados públicos aparecem na Agenda Pública. Comunicados restritos aparecem na Agenda Restrita para usuários com indicação ativa/role ACTIVE.
                    </p>

                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.8fr)", gap: 14 }}>
                      <label style={UI.label}>
                        Título na Agenda
                        <input
                          style={UI.input}
                          value={form.agenda_title}
                          onChange={(e) => setForm((old) => ({ ...old, agenda_title: e.target.value }))}
                          placeholder="Se vazio, usa o título do comunicado"
                        />
                      </label>

                      <label style={UI.label}>
                        Visibilidade na Agenda
                        <select
                          style={UI.input}
                          value={form.agenda_access_level}
                          onChange={(e) => setForm((old) => ({ ...old, agenda_access_level: e.target.value as "PUBLIC" | "RESTRICTED" }))}
                        >
                          <option value="PUBLIC">Agenda Pública</option>
                          <option value="RESTRICTED">Agenda Restrita</option>
                        </select>
                      </label>
                    </div>

                    <label style={UI.label}>
                      Descrição na Agenda
                      <textarea
                        style={{ ...UI.input, minHeight: 100, resize: "vertical" }}
                        value={form.agenda_description}
                        onChange={(e) => setForm((old) => ({ ...old, agenda_description: e.target.value }))}
                        placeholder="Se vazio, usa o conteúdo do comunicado"
                      />
                    </label>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                      <label style={UI.label}>
                        Início na Agenda
                        <input
                          type="datetime-local"
                          style={UI.input}
                          value={form.agenda_start_at}
                          onChange={(e) => setForm((old) => ({ ...old, agenda_start_at: e.target.value }))}
                        />
                      </label>

                      <label style={UI.label}>
                        Fim na Agenda
                        <input
                          type="datetime-local"
                          style={UI.input}
                          value={form.agenda_end_at}
                          onChange={(e) => setForm((old) => ({ ...old, agenda_end_at: e.target.value }))}
                        />
                      </label>
                    </div>
                  </div>
                ) : null}
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="gp-btn" disabled={saving || uploading} onClick={saveComunicado}>
                  {saving || uploading ? "Salvando..." : form.id ? "Salvar alterações" : form.publish_to_agenda ? "Publicar comunicado e agenda" : "Publicar comunicado"}
                </button>

                {form.id ? (
                  <button className="gp-btn" disabled={saving || uploading} onClick={resetPublicationState}>
                    Cancelar edição
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 14 }}>
            <div style={UI.eyebrow}>Comunicados ativos</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Lista oficial</div>

            {loading ? (
              <div style={UI.softCard}>Carregando comunicados...</div>
            ) : comunicados.length === 0 ? (
              <div style={UI.softCard}>Nenhum comunicado ativo encontrado.</div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {comunicados.map((item) => {
                  const restrictedBlocked = !item.is_public && !canReadRestricted;

                  return (
                    <article key={item.id} style={UI.softCard}>
                      <div style={{ display: "grid", gap: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div style={{ fontWeight: 900, color: "#f2f2f2", fontSize: 20 }}>{item.title}</div>
                            <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 13 }}>
                              Criado em {formatDate(item.created_at)} • {item.is_public ? "Público" : "Restrito"}
                            </div>
                          </div>

                          <span style={getPermissionBadgeStyle(item.is_public || canReadRestricted)}>
                            {item.is_public ? "Público" : restrictedBlocked ? "Restrito bloqueado" : "Restrito liberado"}
                          </span>
                        </div>

                        <div style={{ color: "rgba(242,242,242,0.76)", lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
                          {restrictedBlocked ? "Você não possui permissão para ler este comunicado restrito." : item.content || "Sem conteúdo textual."}
                        </div>

                        {!restrictedBlocked && (comunicadoMaterials[item.id] || []).length > 0 ? (
                          <div style={{ display: "grid", gap: 8 }}>
                            <div style={{ color: "#d3a028", fontSize: 12, fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                              Anexos
                            </div>

                            {(comunicadoMaterials[item.id] || []).map((material) => (
                              <div
                                key={material.id}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: 10,
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                  padding: "10px 12px",
                                  borderRadius: 14,
                                  border: "1px solid rgba(211,160,40,0.12)",
                                  background: "rgba(0,0,0,0.18)",
                                }}
                              >
                                <div style={{ color: "#f2f2f2", fontWeight: 800 }}>
                                  {getFileKindIcon(material.title || material.storage_path, material.file_type)} {material.title || material.storage_path}
                                </div>

                                <button
                                  className="gp-btn"
                                  disabled={saving}
                                  onClick={() => downloadComunicadoMaterial(item.id, material)}
                                >
                                  Baixar anexo
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <button
                            className="gp-btn"
                            disabled={restrictedBlocked}
                            style={{ opacity: restrictedBlocked ? 0.62 : 1 }}
                            onClick={() => registerReceiptOnce(item.id, "READ")}
                          >
                            Marcar leitura
                          </button>

                          <button
                            className="gp-btn"
                            disabled={restrictedBlocked}
                            style={{ opacity: restrictedBlocked ? 0.62 : 1 }}
                            onClick={() => registerReceiptOnce(item.id, "CONFIRMED")}
                          >
                            Confirmar ciência
                          </button>

                          {canPost ? (
                            <button className="gp-btn" onClick={() => editComunicado(item)}>
                              Editar
                            </button>
                          ) : null}

                          {canDeleteConscious ? (
                            <button className="gp-btn" disabled={saving} onClick={() => deleteComunicadoConsciente(item.id)}>
                              Deletar
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {canAccessOperationalIntelligence ? <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 14 }}>
            <div style={UI.eyebrow}>Inteligência operacional</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Painel para superiores</div>
            <p style={UI.subtitle}>
              Lista priorizada para reunião, alinhamento e reativação. A pontuação sobe de 1 em 1 por comunicado único engajado,
              sem inflar por cliques repetidos.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
              {STATUS_FILTERS.filter((x) => x.value !== "ALL").map((filter) =>
                renderResumoCard(filter.label, n(statusCounts[filter.value]), "usuários", filter.value)
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(220px, 320px)", gap: 12 }}>
              <input
                style={UI.input}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, telefone, email, cargo ou role..."
              />

              <select style={UI.input} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                {STATUS_FILTERS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {filteredIntel.length === 0 ? (
                <div style={UI.softCard}>Nenhum usuário encontrado para o filtro selecionado.</div>
              ) : (
                filteredIntel.slice(0, 30).map((item) => {
                  const wa = whatsappHref(item.phone);

                  return (
                    <div key={item.usuario_id} style={UI.softCard}>
                      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.8fr)", gap: 12 }}>
                        <div style={{ display: "grid", gap: 6 }}>
                          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                            <strong style={{ color: "#f2f2f2", fontSize: 18 }}>{item.full_name || "Sem nome"}</strong>
                            <span style={statusBadgeStyle(item.status_operacional)}>{statusLabel(item.status_operacional)}</span>
                          </div>

                          <div style={{ color: "rgba(242,242,242,0.70)", lineHeight: 1.5 }}>
                            {item.phone || "Sem telefone"} • {item.email || "Sem email"}
                          </div>

                          <div style={{ color: "rgba(242,242,242,0.58)", fontSize: 13 }}>
                            {item.cargo_atual || "Sem cargo"} • {displayRole(item.role_atual)} • status: {item.status || "—"}
                          </div>
                        </div>

                        <div style={{ display: "grid", gap: 8, justifyItems: "end", alignContent: "center" }}>
                          <div style={{ color: "#f2f2f2", fontWeight: 900 }}>
                            {n(item.pontos)} ponto(s) • {n(item.total_interacoes_brutas)} interação(ões)
                          </div>

                          <div style={{ color: "rgba(242,242,242,0.58)", fontSize: 13 }}>
                            Última interação: {formatDate(item.ultima_interacao)}
                          </div>

                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                            {wa ? (
                              <a className="gp-btn" href={wa} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                                WhatsApp
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section> : null}
      </div>
    </div>
  );
}
