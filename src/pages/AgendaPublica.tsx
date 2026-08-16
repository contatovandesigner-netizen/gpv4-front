// src/pages/AgendaPublica.tsx

import { useEffect, useMemo, useState } from "react";
import { registrarEventoPublicoAgenda } from "../lib/missoes";
import { supabase } from "../lib/supabase";
import AgendaWelcome from "../components/AgendaWelcome";
import { loadAgendaWelcome, type ResolvedAgendaWelcome } from "../lib/agendaWelcome";
import { BasePoliticaService, type RegistroBase } from "../services/base/basePoliticaService";

type AccessLevel = "PUBLIC" | "RESTRICTED";

type DerivedStatus =
  | "TODAY"
  | "IN_PROGRESS"
  | "IN_PROGRESS_OPEN_END"
  | "UPCOMING"
  | "OVERDUE"
  | "ARCHIVED"
  | "UNSCHEDULED";

type PublicEvaluationLevel =
  | "PENDING"
  | "READ"
  | "ACKNOWLEDGED"
  | "ENGAGED"
  | "COMPLETED";

type PublicUserContext = {
  email: string | null;
  nome: string | null;
  tipo: string | null;
  status: string | null;
};

type AgendaRow = {
  id: string;
  titulo: string | null;
  descricao: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: string | null;
  tipo?: string | null;
  pasta?: string | null;
  quantidade_alvo?: number | null;
  unidade_alvo?: string | null;
  status_operacional?: DerivedStatus | null;
  access_level: AccessLevel | null;
  archived_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_archived?: boolean | null;
  is_historical?: boolean | null;
  is_operational?: boolean | null;
  starts_today?: boolean | null;
  is_in_progress?: boolean | null;
  is_in_progress_open_end?: boolean | null;
  is_upcoming?: boolean | null;
  is_overdue?: boolean | null;
  is_unscheduled?: boolean | null;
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

type MissaoData = {
  pontuacao: number;
  nivel: number;
  status: string;
  apto: boolean;
  total_eventos?: number;
  leituras?: number;
  aberturas?: number;
  downloads?: number;
  ciencias?: number;
  participacoes?: number;
};

type AgendaLocalEvaluation = {
  read: boolean;
  acknowledged: boolean;
  participated: boolean;
  opened: boolean;
  downloads: number;
  openedAssetIds?: string[];
  downloadedAssetIds?: string[];
};

const LOCAL_EVALUATION_KEY = "gp_agenda_publica_avaliacao_v1";

const PUBLIC_ACTIVE_STATUSES: DerivedStatus[] = [
  "TODAY",
  "IN_PROGRESS",
  "IN_PROGRESS_OPEN_END",
  "UPCOMING",
];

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
    background:
      "linear-gradient(180deg, rgba(5,24,20,0.92) 0%, rgba(4,18,15,0.94) 100%)",
    border: "1px solid rgba(211,160,40,0.16)",
    borderRadius: 28,
    padding: 24,
    boxShadow: "0 18px 48px rgba(0,0,0,0.28)",
  } as const,
  sectionCard: {
    background:
      "linear-gradient(180deg, rgba(5,24,20,0.86) 0%, rgba(4,18,15,0.9) 100%)",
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
    maxWidth: 860,
  } as const,
  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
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

function fmtDateBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("pt-BR");
}

function fmtTimeBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function fmtDateTimeCompactBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const date = fmtDateBR(iso);
  const time = fmtTimeBR(iso);
  if (date === "-" && time === "-") return "-";
  if (time === "-") return date;
  return `${date} às ${time}`;
}

function safeDownloadName(fileName: string | null | undefined) {
  const base = (fileName ?? "arquivo").trim();
  return base.length ? base : "arquivo";
}

function extFromName(name: string) {
  const idx = name.lastIndexOf(".");
  if (idx <= 0) return "";
  return name.slice(idx + 1).toLowerCase();
}

function getRowStartDate(row: AgendaRow) {
  if (!row.data_inicio) return null;
  const d = new Date(row.data_inicio);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function getRowEndDate(row: AgendaRow) {
  if (!row.data_fim) return null;
  const d = new Date(row.data_fim);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getDerivedStatus(row: AgendaRow): DerivedStatus {
  if (row.status_operacional === "IN_PROGRESS_OPEN_END") return "IN_PROGRESS";
  if (row.status_operacional) return row.status_operacional;
  if (row.archived_at || row.is_archived) return "ARCHIVED";

  if (row.is_in_progress || row.is_in_progress_open_end) return "IN_PROGRESS";
  if (row.starts_today) return "TODAY";
  if (row.is_upcoming) return "UPCOMING";
  if (row.is_overdue) return "OVERDUE";
  if (row.is_unscheduled) return "UNSCHEDULED";

  const now = new Date();
  const start = getRowStartDate(row);
  const end = getRowEndDate(row);

  if (start && isSameDay(start, now)) return "TODAY";
  if (start && end && start.getTime() <= now.getTime() && end.getTime() >= now.getTime()) {
    return "IN_PROGRESS";
  }
  if (start && !end && start.getTime() <= now.getTime()) return "IN_PROGRESS";
  if (start && start.getTime() > now.getTime()) return "UPCOMING";
  if (end && end.getTime() < now.getTime()) return "OVERDUE";

  return "UNSCHEDULED";
}

function isPublicActiveAgenda(row: AgendaRow) {
  const derived = getDerivedStatus(row);

  if (row.access_level !== "PUBLIC") return false;
  if (row.archived_at || row.is_archived) return false;
  if (row.is_historical) return false;
  if (row.is_operational === false) return false;

  return PUBLIC_ACTIVE_STATUSES.includes(derived);
}

function fmtPublicStatusLabel(status: DerivedStatus) {
  if (status === "TODAY") return "AÇÃO DE HOJE";
  if (status === "IN_PROGRESS") return "EM ANDAMENTO";
  if (status === "UPCOMING") return "PRÓXIMA AÇÃO";
  if (status === "OVERDUE") return "ENCERRADA";
  if (status === "ARCHIVED") return "INDISPONÍVEL";
  return "SEM DATA";
}

function normalizeAgendaClassification(value?: string | null) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[-\s]+/g, "_");
}

function isMissionAgenda(row: AgendaRow) {
  const tipo = normalizeAgendaClassification(row.tipo);
  return tipo === "MISSAO";
}

function isEventAgenda(row: AgendaRow) {
  const tipo = normalizeAgendaClassification(row.tipo);
  return tipo === "EVENTO";
}

function isPlainAgenda(row: AgendaRow) {
  const tipo = normalizeAgendaClassification(row.tipo);
  return tipo === "AGENDA" && !isMissionAgenda(row) && !isEventAgenda(row);
}

function fmtAgendaContentTypeLabel(row: AgendaRow) {
  const tipo = normalizeAgendaClassification(row.tipo);
  const pasta = normalizeAgendaClassification(row.pasta);
  const source = tipo || pasta;

  if (isMissionAgenda(row)) return "MISSÃO";
  if (source === "COMUNICADO" || source === "COMUNICADOS") return "COMUNICADO";
  if (source === "EVENTO" || source === "EVENTOS") return "EVENTO";
  if (source === "REUNIAO" || source === "REUNIOES" || source === "REUNIÃO" || source === "REUNIÕES") return "REUNIÃO";
  if (source === "TREINAMENTO" || source === "TREINAMENTOS") return "TREINAMENTO";
  if (source === "MATERIAL" || source === "MATERIAIS") return "MATERIAL";
  if (source === "DOCUMENTO" || source === "DOCUMENTOS") return "DOCUMENTO";
  if (source === "AGENDA") return "AGENDA";

  return source ? source.replaceAll("_", " ") : "AGENDA";
}

function getAgendaContentTypeBadgeStyle(row: AgendaRow) {
  const label = fmtAgendaContentTypeLabel(row);

  if (label === "COMUNICADO") {
    return {
      ...UI.badgeBase,
      color: "#8fe4ff",
      background: "rgba(55, 122, 160, 0.18)",
      borderColor: "rgba(103, 186, 224, 0.26)",
      padding: "4px 10px",
      fontSize: 11,
    };
  }

  if (label === "MISSÃO") {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
      padding: "4px 10px",
      fontSize: 11,
    };
  }

  return {
    ...UI.badgeBase,
    color: "#d3a028",
    background: "rgba(211,160,40,0.10)",
    borderColor: "rgba(211,160,40,0.16)",
    padding: "4px 10px",
    fontSize: 11,
  };
}

function getStatusBadgeStyle(status: DerivedStatus) {
  if (status === "TODAY") {
    return {
      ...UI.badgeBase,
      color: "#8fe4ff",
      background: "rgba(55, 122, 160, 0.18)",
      borderColor: "rgba(103, 186, 224, 0.26)",
    };
  }

  if (status === "IN_PROGRESS") {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
    };
  }

  if (status === "UPCOMING") {
    return {
      ...UI.badgeBase,
      color: "#ffd58a",
      background: "rgba(160, 115, 19, 0.16)",
      borderColor: "rgba(211,160,40,0.24)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#d9d9d9",
    background: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.10)",
  };
}

function getAssetKind(asset: AgendaAssetRow) {
  const ext = extFromName(asset.file_name || "");
  const mime = (asset.file_type || "").toLowerCase();

  if (mime.includes("pdf") || ext === "pdf") return "PDF";
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext)) return "IMAGEM";
  if (mime.startsWith("video/") || ["mp4", "mov"].includes(ext)) return "VÍDEO";
  if (["doc", "docx"].includes(ext)) return "DOCUMENTO";
  if (["xls", "xlsx"].includes(ext)) return "PLANILHA";
  if (["ppt", "pptx"].includes(ext)) return "APRESENTAÇÃO";
  return "ARQUIVO";
}

function getAssetKindIcon(asset: AgendaAssetRow) {
  const kind = getAssetKind(asset);
  if (kind === "PDF") return "📕";
  if (kind === "IMAGEM") return "🖼️";
  if (kind === "VÍDEO") return "🎬";
  if (kind === "DOCUMENTO") return "📄";
  if (kind === "PLANILHA") return "📊";
  if (kind === "APRESENTAÇÃO") return "🖥️";
  return "📎";
}

const MAX_PUBLIC_POINTS = 300;

type PublicProgressStep = {
  points: number;
  status: string;
  label: string;
};

const PUBLIC_PROGRESS_STEPS: PublicProgressStep[] = [
  { points: 0, status: "INICIANTE", label: "Iniciante" },
  { points: 100, status: "ENGAJADO", label: "Engajado" },
  { points: 200, status: "FORTE_ENGAJAMENTO", label: "Forte engajamento" },
  { points: 300, status: "APTO_INDICACAO", label: "Apto para indicação" },
];

function normalizeProgressStatus(status: string | null | undefined) {
  return String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[-\s]+/g, "_");
}

function getProgressStepByPoints(points: number | null | undefined) {
  const safePoints = Math.max(0, Number(points || 0));
  let current = PUBLIC_PROGRESS_STEPS[0];

  for (const step of PUBLIC_PROGRESS_STEPS) {
    if (safePoints >= step.points) current = step;
  }

  return current;
}

function getProgressStepByStatus(status: string | null | undefined, points: number | null | undefined) {
  const normalized = normalizeProgressStatus(status);
  const byStatus = PUBLIC_PROGRESS_STEPS.find((step) => step.status === normalized);

  return byStatus ?? getProgressStepByPoints(points);
}

function getNextProgressStep(points: number | null | undefined) {
  const safePoints = Math.max(0, Number(points || 0));
  return PUBLIC_PROGRESS_STEPS.find((step) => safePoints < step.points) ?? null;
}

function getProgressPercent(points: number) {
  const safePoints = Math.max(0, Number(points || 0));
  const cappedPoints = Math.min(MAX_PUBLIC_POINTS, safePoints);

  return Math.round((cappedPoints / MAX_PUBLIC_POINTS) * 100);
}

function getNextGoal(points: number) {
  const safePoints = Math.max(0, Number(points || 0));
  const nextStep = getNextProgressStep(safePoints);

  if (!nextStep) return 0;

  return Math.max(0, nextStep.points - safePoints);
}

function fmtProgressStepLabel(status: string | null | undefined, points: number | null | undefined) {
  return getProgressStepByStatus(status, points).label;
}

function fmtNextProgressStepLabel(points: number | null | undefined) {
  return getNextProgressStep(points)?.label ?? "Meta máxima atingida";
}

function getPublicUserLabel(user: PublicUserContext | null) {
  const raw = String(user?.tipo ?? "").trim().toUpperCase();

  if (raw.includes("ASSESSOR")) return "Assessor";
  if (raw.includes("COLABORADOR")) return "Colaborador";
  if (raw.includes("APOIADOR")) return "Apoiador";

  return "Visitante público";
}

function getEmptyEvaluation(): AgendaLocalEvaluation {
  return {
    read: false,
    acknowledged: false,
    participated: false,
    opened: false,
    downloads: 0,
    openedAssetIds: [],
    downloadedAssetIds: [],
  };
}

function readLocalEvaluations() {
  try {
    const raw = localStorage.getItem(LOCAL_EVALUATION_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, AgendaLocalEvaluation>;
  } catch {
    return {};
  }
}

function writeLocalEvaluations(data: Record<string, AgendaLocalEvaluation>) {
  localStorage.setItem(LOCAL_EVALUATION_KEY, JSON.stringify(data));
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message?: unknown }).message ?? "erro desconhecido");
  }
  return "erro desconhecido";
}

function getEvaluationLevel(evaluation: AgendaLocalEvaluation): PublicEvaluationLevel {
  if (evaluation.participated && evaluation.downloads > 0 && evaluation.acknowledged) return "COMPLETED";
  if (evaluation.downloads > 0 || evaluation.participated) return "ENGAGED";
  if (evaluation.acknowledged) return "ACKNOWLEDGED";
  if (evaluation.read || evaluation.opened) return "READ";
  return "PENDING";
}

function fmtEvaluationLabel(level: PublicEvaluationLevel) {
  if (level === "COMPLETED") return "Ação concluída";
  if (level === "ENGAGED") return "Engajado";
  if (level === "ACKNOWLEDGED") return "Ciência confirmada";
  if (level === "READ") return "Leitura registrada";
  return "Pendente";
}

function getEvaluationBadgeStyle(level: PublicEvaluationLevel) {
  if (level === "COMPLETED") {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
    };
  }

  if (level === "ENGAGED") {
    return {
      ...UI.badgeBase,
      color: "#8fe4ff",
      background: "rgba(55, 122, 160, 0.18)",
      borderColor: "rgba(103, 186, 224, 0.26)",
    };
  }

  if (level === "ACKNOWLEDGED" || level === "READ") {
    return {
      ...UI.badgeBase,
      color: "#ffd58a",
      background: "rgba(160, 115, 19, 0.16)",
      borderColor: "rgba(211,160,40,0.24)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#d9d9d9",
    background: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.10)",
  };
}

function openBlobInNewTab(blob: Blob, fallbackDownloadName: string) {
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");

  if (!win) {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fallbackDownloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}

type AgendaPublicaProps = {
  focusAgendaId?: string | null;
};

export default function AgendaPublica({ focusAgendaId = null }: AgendaPublicaProps) {
  const [loading, setLoading] = useState(true);
  const [loadingMissaoData, setLoadingMissaoData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [publicUser, setPublicUser] = useState<PublicUserContext | null>(null);
  const [nucleosIndicados, setNucleosIndicados] = useState<RegistroBase[]>([]);
  const [items, setItems] = useState<AgendaRow[]>([]);
  const [q, setQ] = useState("");

  const [openAgendaId, setOpenAgendaId] = useState<string | null>(null);
  const [assetsByAgenda, setAssetsByAgenda] = useState<Record<string, AgendaAssetRow[]>>({});
  const [assetsLoadingByAgenda, setAssetsLoadingByAgenda] = useState<Record<string, boolean>>({});
  const [assetDownloadingId, setAssetDownloadingId] = useState<string | null>(null);
  const [assetOpeningId, setAssetOpeningId] = useState<string | null>(null);

  const [evaluations, setEvaluations] = useState<Record<string, AgendaLocalEvaluation>>({});
  const [missaoData, setMissaoData] = useState<MissaoData | null>(null);
  const [primeiroAcessoLiberado, setPrimeiroAcessoLiberado] = useState(false);
  const [welcomeConfig, setWelcomeConfig] = useState<ResolvedAgendaWelcome | null>(null);
  const [positiveFeedback, setPositiveFeedback] = useState<string | null>(null);
  const [actionWarningByAgenda, setActionWarningByAgenda] = useState<Record<string, string>>({});
  const [milestoneCelebration, setMilestoneCelebration] = useState<PublicProgressStep | null>(null);

  useEffect(() => {
    if (!focusAgendaId) return;
    if (!items.some((item) => item.id === focusAgendaId)) return;

    setOpenAgendaId(focusAgendaId);

    window.setTimeout(() => {
      document
        .getElementById(`agenda-item-${focusAgendaId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }, [focusAgendaId, items]);

  const filteredItems = useMemo(() => {
    const term = q.trim().toLowerCase();

    return items.filter((item) => {
      if (!isPublicActiveAgenda(item)) return false;

      if (!term) return true;

      const title = String(item.titulo ?? "").toLowerCase();
      const description = String(item.descricao ?? "").toLowerCase();

      return title.includes(term) || description.includes(term);
    });
  }, [items, q]);

  const todayItems = useMemo(
    () => filteredItems.filter((item) => getDerivedStatus(item) === "TODAY"),
    [filteredItems]
  );

  const inProgressItems = useMemo(
    () => filteredItems.filter((item) => getDerivedStatus(item) === "IN_PROGRESS"),
    [filteredItems]
  );

  const publicAgendaItems = useMemo(
    () => filteredItems.filter((item) => isPlainAgenda(item)),
    [filteredItems]
  );

  const activeMissionItems = useMemo(
    () => filteredItems.filter((item) => isMissionAgenda(item)),
    [filteredItems]
  );

  const activeEventItems = useMemo(
    () => filteredItems.filter((item) => isEventAgenda(item)),
    [filteredItems]
  );

  const upcomingItems = useMemo(
    () => filteredItems.filter((item) => getDerivedStatus(item) === "UPCOMING"),
    [filteredItems]
  );

  const totalDownloads = useMemo(() => {
    return Object.values(evaluations).reduce((sum, item) => sum + (item.downloads ?? 0), 0);
  }, [evaluations]);

  const totalRead = useMemo(() => {
    return Object.values(evaluations).filter((item) => item.read || item.opened).length;
  }, [evaluations]);

  const totalAcknowledged = useMemo(() => {
    return Object.values(evaluations).filter((item) => item.acknowledged).length;
  }, [evaluations]);

  const totalParticipated = useMemo(() => {
    return Object.values(evaluations).filter((item) => item.participated).length;
  }, [evaluations]);

  const missionProgressPercent = useMemo(() => {
    if (!missaoData) return 0;
    return getProgressPercent(missaoData.pontuacao);
  }, [missaoData]);

  const missingPointsNextGoal = useMemo(() => {
    if (!missaoData) return 100;
    return getNextGoal(missaoData.pontuacao);
  }, [missaoData]);

  const currentProgressLabel = useMemo(() => {
    return fmtProgressStepLabel(missaoData?.status ?? "INICIANTE", missaoData?.pontuacao ?? 0);
  }, [missaoData]);

  const nextProgressLabel = useMemo(() => {
    return fmtNextProgressStepLabel(missaoData?.pontuacao ?? 0);
  }, [missaoData]);

  const nextProgressPoints = useMemo(() => {
    return getNextProgressStep(missaoData?.pontuacao ?? 0)?.points ?? MAX_PUBLIC_POINTS;
  }, [missaoData]);

  const publicAchievements = useMemo(
    () => [
      {
        title: "Primeiro passo",
        description: "Realizou a primeira ação válida na Agenda.",
        unlocked: (missaoData?.pontuacao ?? 0) >= 1,
      },
      {
        title: "Leitor atento",
        description: "Registrou uma leitura e se manteve informado.",
        unlocked: (missaoData?.leituras ?? totalRead) >= 1,
      },
      {
        title: "Compromisso confirmado",
        description: "Confirmou ciência de uma ação da comunidade.",
        unlocked: (missaoData?.ciencias ?? totalAcknowledged) >= 1,
      },
      {
        title: "Presença que conta",
        description: "Registrou participação em uma ação ou evento.",
        unlocked: (missaoData?.participacoes ?? totalParticipated) >= 1,
      },
    ],
    [missaoData, totalAcknowledged, totalParticipated, totalRead]
  );

  function showPositiveFeedback(message: string) {
    setPositiveFeedback(message);
    window.setTimeout(() => {
      setPositiveFeedback((current) => (current === message ? null : current));
    }, 5000);
  }

  useEffect(() => {
    const points = missaoData?.pontuacao ?? 0;
    const reached = [...PUBLIC_PROGRESS_STEPS]
      .reverse()
      .find((step) => step.points > 0 && points >= step.points);

    if (!reached) return;

    const celebrationKey = `gp_agenda_celebracao_${reached.points}`;
    if (sessionStorage.getItem(celebrationKey)) return;

    sessionStorage.setItem(celebrationKey, "1");
    setMilestoneCelebration(reached);
  }, [missaoData?.pontuacao]);

  function updateEvaluation(agendaId: string, patch: Partial<AgendaLocalEvaluation>) {
    setEvaluations((prev) => {
      const current = prev[agendaId] ?? getEmptyEvaluation();
      const next = {
        ...prev,
        [agendaId]: {
          ...current,
          ...patch,
        },
      };

      writeLocalEvaluations(next);
      return next;
    });
  }

  async function markRead(agendaId: string) {
    setError(null);

    const evaluation = evaluations[agendaId] ?? getEmptyEvaluation();
    const agendaAssets = assetsByAgenda[agendaId] ?? [];
    const openedAssetIds = new Set(evaluation.openedAssetIds ?? []);
    const downloadedAssetIds = new Set(evaluation.downloadedAssetIds ?? []);
    const consumedAllMaterials = agendaAssets.every(
      (asset) => openedAssetIds.has(asset.id) && downloadedAssetIds.has(asset.id)
    );
    if (agendaAssets.length > 0 && !consumedAllMaterials) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: "Atenção: antes de confirmar qualquer ação, abra e baixe todos os materiais em anexo.",
      }));
      return;
    }

    try {
      await registrarEventoPublicoAgenda({
        eventType: "READ",
        agendaId,
      });

      updateEvaluation(agendaId, { read: true });
      setActionWarningByAgenda((prev) => ({ ...prev, [agendaId]: "" }));
      await loadMissaoData();
      showPositiveFeedback("Leitura registrada. Obrigado por se manter informado.");
    } catch (e: unknown) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: e instanceof Error ? e.message : "Não foi possível registrar a leitura.",
      }));
    }
  }

  async function markAcknowledged(agendaId: string) {
    setError(null);

    const evaluation = evaluations[agendaId] ?? getEmptyEvaluation();
    const agendaAssets = assetsByAgenda[agendaId] ?? [];
    const openedAssetIds = new Set(evaluation.openedAssetIds ?? []);
    const downloadedAssetIds = new Set(evaluation.downloadedAssetIds ?? []);
    const consumedAllMaterials = agendaAssets.every(
      (asset) => openedAssetIds.has(asset.id) && downloadedAssetIds.has(asset.id)
    );
    if (agendaAssets.length > 0 && !consumedAllMaterials) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: "Atenção: antes de confirmar qualquer ação, abra e baixe todos os materiais em anexo.",
      }));
      return;
    }

    try {
      await registrarEventoPublicoAgenda({
        eventType: "ACKNOWLEDGED",
        agendaId,
      });

      updateEvaluation(agendaId, { read: true, acknowledged: true });
      setActionWarningByAgenda((prev) => ({ ...prev, [agendaId]: "" }));
      await loadMissaoData();
      showPositiveFeedback("Ciência confirmada. Sua atenção fortalece nossa organização.");
    } catch (e: unknown) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: e instanceof Error ? e.message : "Não foi possível registrar a ciência.",
      }));
    }
  }

  async function markParticipated(agendaId: string) {
    setError(null);

    const evaluation = evaluations[agendaId] ?? getEmptyEvaluation();
    const agendaAssets = assetsByAgenda[agendaId] ?? [];
    const openedAssetIds = new Set(evaluation.openedAssetIds ?? []);
    const downloadedAssetIds = new Set(evaluation.downloadedAssetIds ?? []);
    const consumedAllMaterials = agendaAssets.every(
      (asset) => openedAssetIds.has(asset.id) && downloadedAssetIds.has(asset.id)
    );
    if (agendaAssets.length > 0 && !consumedAllMaterials) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: "Atenção: antes de confirmar qualquer ação, abra e baixe todos os materiais em anexo.",
      }));
      return;
    }

    try {
      await registrarEventoPublicoAgenda({
        eventType: "PARTICIPATED",
        agendaId,
      });

      updateEvaluation(agendaId, {
        read: true,
        acknowledged: true,
        participated: true,
      });
      setActionWarningByAgenda((prev) => ({ ...prev, [agendaId]: "" }));
      await loadMissaoData();
      showPositiveFeedback("Participação registrada. Sua presença faz diferença.");
    } catch (e: unknown) {
      setActionWarningByAgenda((prev) => ({
        ...prev,
        [agendaId]: e instanceof Error ? e.message : "Não foi possível registrar a participação.",
      }));
    }
  }

  async function loadPublicUser() {
    const emailLocal = localStorage.getItem("cadastro_email")?.trim().toLowerCase() ?? null;
    const { data: sessionData } = await supabase.auth.getSession();
    const email = emailLocal ?? sessionData.session?.user.email?.trim().toLowerCase() ?? null;
    const tipo = localStorage.getItem("cadastro_tipo")?.trim() ?? null;
    const nome = localStorage.getItem("cadastro_nome")?.trim() ?? null;

    if (!email) {
      setNucleosIndicados([]);
    } else {
      try {
        setNucleosIndicados(await BasePoliticaService.listarNucleosPublicos(email));
      } catch (nucleoError) {
        console.warn("[AGENDA_PUBLICA] consulta de nÃºcleos indisponÃ­vel:", nucleoError);
        setNucleosIndicados([]);
      }
    }

    setPublicUser({
      email,
      nome,
      tipo,
      status: email ? "cadastro público" : "acesso público",
    });
  }

  async function loadMissaoData() {
    const email = localStorage.getItem("cadastro_email")?.trim().toLowerCase();

    if (!email) {
      setMissaoData({
        pontuacao: 0,
        nivel: 0,
        status: "INICIANTE",
        apto: false,
        total_eventos: 0,
        leituras: 0,
        aberturas: 0,
        downloads: 0,
        ciencias: 0,
        participacoes: 0,
      });
      setLoadingMissaoData(false);
      return;
    }

    setLoadingMissaoData(true);

    try {
      const { data, error } = await supabase
        .schema("gp")
        .rpc("rpc_get_public_mission_metrics", {
          p_email: email,
        });

      if (error) {
        console.error("[AGENDA_PUBLICA] erro ao carregar métricas públicas:", error);
        setMissaoData({
          pontuacao: 0,
          nivel: 0,
          status: "INICIANTE",
          apto: false,
          total_eventos: 0,
          leituras: 0,
          aberturas: 0,
          downloads: 0,
          ciencias: 0,
          participacoes: 0,
        });
        return;
      }

      const metrics = (data ?? {}) as Partial<MissaoData>;

      setMissaoData({
        pontuacao: Number(metrics.pontuacao ?? 0),
        nivel: Number(metrics.nivel ?? 0),
        status: String(metrics.status ?? "INICIANTE"),
        apto: Boolean(metrics.apto ?? false),
        total_eventos: Number(metrics.total_eventos ?? 0),
        leituras: Number(metrics.leituras ?? 0),
        aberturas: Number(metrics.aberturas ?? 0),
        downloads: Number(metrics.downloads ?? 0),
        ciencias: Number(metrics.ciencias ?? 0),
        participacoes: Number(metrics.participacoes ?? 0),
      });
    } catch (e) {
      console.error("[AGENDA_PUBLICA] falha inesperada ao carregar métricas públicas:", e);
      setMissaoData({
        pontuacao: 0,
        nivel: 0,
        status: "INICIANTE",
        apto: false,
        total_eventos: 0,
        leituras: 0,
        aberturas: 0,
        downloads: 0,
        ciencias: 0,
        participacoes: 0,
      });
    } finally {
      setLoadingMissaoData(false);
    }
  }

  async function hydrateAgendaTipoPasta(rows: AgendaRow[]) {
    const ids = rows.map((item) => item.id).filter(Boolean);

    if (!ids.length) return rows;

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_agenda")
      .select("id,tipo,pasta")
      .in("id", ids);

    if (error) {
      console.error("[AGENDA_PUBLICA] não foi possível carregar tipo/pasta da Agenda:", error);
      return rows;
    }

    const metaById = new Map(
      ((data ?? []) as Array<{ id: string; tipo: string | null; pasta: string | null }>).map((item) => [
        item.id,
        item,
      ])
    );

    return rows.map((row) => {
      const meta = metaById.get(row.id);

      if (!meta) return row;

      return {
        ...row,
        tipo: meta.tipo,
        pasta: meta.pasta,
      };
    });

    /* vínculo de Núcleo é carregado junto com a identidade pública */
    /*
    } catch (nucleoError) {
      console.warn("[AGENDA_PUBLICA] nÃºcleos indicados indisponÃ­veis:", nucleoError);
      setNucleosIndicados([]);
    } */
  }

  async function loadPrimeiroAcessoLiberado() {
    const email = localStorage.getItem("cadastro_email")?.trim().toLowerCase();

    if (!email) {
      setPrimeiroAcessoLiberado(false);
      return;
    }

    const { data, error } = await supabase
      .schema("gp")
      .rpc("rpc_consultar_primeiro_acesso", {
        p_email: email,
      });

    if (error) {
      console.error("[AGENDA_PUBLICA] erro ao consultar primeiro acesso:", error);
      setPrimeiroAcessoLiberado(false);
      return;
    }

    setPrimeiroAcessoLiberado(
      Boolean((data as { liberado?: boolean } | null)?.liberado)
    );
  }

  async function loadAgendaPublica() {
    setLoading(true);
    setError(null);

    const baseSelect = `
      id,
      titulo,
      descricao,
      quantidade_alvo,
      unidade_alvo,
      data_inicio,
      data_fim,
      status,
      status_operacional,
      access_level,
      archived_at,
      created_at,
      updated_at,
      is_archived,
      is_historical,
      is_operational,
      starts_today,
      is_in_progress,
      is_in_progress_open_end,
      is_upcoming,
      is_overdue,
      is_unscheduled
    `;

    const result = await supabase
      .schema("gp")
      .from("v_agenda_operacional")
      .select(baseSelect)
      .eq("access_level", "PUBLIC")
      .is("archived_at", null)
      .eq("is_operational", true)
      .in("status_operacional", PUBLIC_ACTIVE_STATUSES)
      .order("data_inicio", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100);

    if (result.error) {
      setItems([]);
      setError(`Erro ao carregar Agenda Pública: ${result.error.message}`);
      setLoading(false);
      return;
    }

    const baseRows = ((result.data as AgendaRow[]) ?? []);
    const rowsNeedHydration = baseRows.some((row) => !row.tipo && !row.pasta);
    const hydratedRows = rowsNeedHydration ? await hydrateAgendaTipoPasta(baseRows) : baseRows;

    setItems(hydratedRows);
    await loadAssetsForAgendas(hydratedRows.map((row) => row.id));
    setLoading(false);
  }

  async function loadAssetsForAgendas(agendaIds: string[]) {
    if (agendaIds.length === 0) {
      setAssetsByAgenda({});
      return;
    }

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_agenda_assets")
      .select("id,agenda_id,file_name,file_type,storage_path,created_at,archived_at")
      .in("agenda_id", agendaIds)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) {
      console.error("[AGENDA_PUBLICA] não foi possível carregar os anexos públicos:", error);
      return;
    }

    const grouped = Object.fromEntries(
      agendaIds.map((agendaId) => [agendaId, [] as AgendaAssetRow[]])
    ) as Record<string, AgendaAssetRow[]>;

    for (const asset of (data as AgendaAssetRow[]) ?? []) {
      grouped[asset.agenda_id] = [...(grouped[asset.agenda_id] ?? []), asset];
    }

    setAssetsByAgenda(grouped);
  }

  async function loadAssetsForAgenda(agendaId: string) {
    setAssetsLoadingByAgenda((prev) => ({ ...prev, [agendaId]: true }));
    setError(null);

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_agenda_assets")
      .select("id,agenda_id,file_name,file_type,storage_path,created_at,archived_at")
      .eq("agenda_id", agendaId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      setAssetsByAgenda((prev) => ({ ...prev, [agendaId]: [] }));
      setAssetsLoadingByAgenda((prev) => ({ ...prev, [agendaId]: false }));
      setError(
        "Não foi possível carregar os anexos públicos. Verifique a policy SELECT pública de gp.gp_agenda_assets no banco."
      );
      return;
    }

    setAssetsByAgenda((prev) => ({
      ...prev,
      [agendaId]: (data as AgendaAssetRow[]) ?? [],
    }));

    setAssetsLoadingByAgenda((prev) => ({
      ...prev,
      [agendaId]: false,
    }));
  }

  async function toggleAssets(agendaId: string) {
    if (openAgendaId === agendaId) {
      setOpenAgendaId(null);
      return;
    }

    setOpenAgendaId(agendaId);

    if (!assetsByAgenda[agendaId]) {
      await loadAssetsForAgenda(agendaId);
    }
  }

  async function getAssetBlob(asset: AgendaAssetRow) {
    const { data, error } = await supabase.storage
      .from("gp-materials")
      .download(asset.storage_path);

    if (error) {
      throw new Error(error.message);
    }

    return data as Blob;
  }

  async function onOpenAsset(asset: AgendaAssetRow) {
    if (!asset?.storage_path) {
      setError("Anexo sem storage_path.");
      return;
    }

    setAssetOpeningId(asset.id);
    setError(null);

    try {
      const blob = await getAssetBlob(asset);
      openBlobInNewTab(blob, safeDownloadName(asset.file_name));

      try {
        await registrarEventoPublicoAgenda({
          eventType: "OPEN",
          agendaId: asset.agenda_id,
          agendaAssetId: asset.id,
        });

        const current = evaluations[asset.agenda_id] ?? getEmptyEvaluation();
        const nextOpenedAssetIds = Array.from(new Set([...(current.openedAssetIds ?? []), asset.id]));
        updateEvaluation(asset.agenda_id, {
          opened: true,
          openedAssetIds: nextOpenedAssetIds,
        });
        const downloadedAssetIds = new Set(current.downloadedAssetIds ?? []);
        if (
          (assetsByAgenda[asset.agenda_id] ?? []).every(
            (item) => nextOpenedAssetIds.includes(item.id) && downloadedAssetIds.has(item.id)
          )
        ) {
          setActionWarningByAgenda((prev) => ({ ...prev, [asset.agenda_id]: "" }));
        }
        await loadMissaoData();
        showPositiveFeedback("Anexo aberto. Você deu mais um passo na sua jornada.");
      } catch (engagementError: unknown) {
        setError(
          `Anexo aberto, mas não foi possível registrar a abertura oficial: ${getErrorMessage(engagementError)}`
        );
      }
    } catch (e: unknown) {
      setError(`Falha ao abrir anexo: ${getErrorMessage(e)}`);
    } finally {
      setAssetOpeningId(null);
    }
  }

  async function onDownloadAsset(asset: AgendaAssetRow) {
    if (!asset?.storage_path) {
      setError("Anexo sem storage_path.");
      return;
    }

    setAssetDownloadingId(asset.id);
    setError(null);

    try {
      const blob = await getAssetBlob(asset);
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = safeDownloadName(asset.file_name);
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1500);

      try {
        await registrarEventoPublicoAgenda({
          eventType: "DOWNLOAD",
          agendaId: asset.agenda_id,
          agendaAssetId: asset.id,
        });

        const current = evaluations[asset.agenda_id] ?? getEmptyEvaluation();
        const nextDownloadedAssetIds = Array.from(
          new Set([...(current.downloadedAssetIds ?? []), asset.id])
        );
        updateEvaluation(asset.agenda_id, {
          downloads: (current.downloads ?? 0) + 1,
          downloadedAssetIds: nextDownloadedAssetIds,
        });
        const openedAssetIds = new Set(current.openedAssetIds ?? []);
        if (
          (assetsByAgenda[asset.agenda_id] ?? []).every(
            (item) => openedAssetIds.has(item.id) && nextDownloadedAssetIds.includes(item.id)
          )
        ) {
          setActionWarningByAgenda((prev) => ({ ...prev, [asset.agenda_id]: "" }));
        }

        await loadMissaoData();
        showPositiveFeedback("Material baixado. Você está preparado para a próxima ação.");
      } catch (engagementError: unknown) {
        setError(
          `Arquivo baixado, mas não foi possível registrar o download oficial: ${getErrorMessage(engagementError)}`
        );
      }
    } catch (e: unknown) {
      setError(`Falha no download do anexo: ${getErrorMessage(e)}`);
    } finally {
      setAssetDownloadingId(null);
    }
  }

  useEffect(() => {
    setEvaluations(readLocalEvaluations());
    loadPublicUser();
    loadPrimeiroAcessoLiberado();
    loadAgendaPublica();
    loadMissaoData();
    loadAgendaWelcome()
      .then(setWelcomeConfig)
      .catch((welcomeError) => {
        console.warn("[AGENDA_WELCOME] configuração pública indisponível:", welcomeError);
        setWelcomeConfig(null);
      });
  }, []);

  return (
    <main className="gp-responsive-page gp-agenda-publica" style={UI.container}>
      <div style={UI.pageShell}>
        <section style={UI.heroCard}>
          <div style={{ display: "grid", gap: 16 }}>
            <div style={UI.eyebrow}>Central pública de mobilização</div>

            <h1 style={UI.title}>Agenda, Missões e Eventos Públicos</h1>

            <p style={UI.subtitle}>
              Acompanhe as ações públicas, abra anexos, baixe materiais oficiais,
              confirme leitura, registre ciência e marque sua participação nas missões.
            </p>

            <div
              style={{
                ...UI.softCard,
                display: "grid",
                gap: 10,
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              }}
            >
              <div>
                <div style={UI.statLabel}>Usuário</div>
                <div style={{ color: "#f2f2f2", fontWeight: 900 }}>
                  {publicUser?.nome || publicUser?.email || "Acesso público"}
                </div>
              </div>

              <div>
                <div style={UI.statLabel}>Perfil</div>
                <div style={{ color: "#f2f2f2", fontWeight: 900 }}>
                  {getPublicUserLabel(publicUser)}
                </div>
              </div>

              <div>
                <div style={UI.statLabel}>Acesso</div>
                <div style={{ color: "#f2f2f2", fontWeight: 900 }}>
                  Agenda, missões, eventos e anexos públicos
                </div>
              </div>
            </div>

            {publicUser?.email && nucleosIndicados.length > 0 && (
              <div style={{ ...UI.softCard, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
                <div style={{ display: "grid", gap: 5 }}>
                  <strong style={{ color: "#d3a028" }}>Núcleos de Base</strong>
                  <span style={{ color: "rgba(242,242,242,0.74)" }}>
                    Acesse somente os Núcleos e territórios para os quais você foi indicado.
                  </span>
                </div>
                <a className="gp-btn" href="/nucleo-base" style={{ textDecoration: "none" }}>
                  Acessar meus Núcleos
                </a>
              </div>
            )}

            {primeiroAcessoLiberado && publicUser?.email && (
              <div
                role="status"
                style={{
                  ...UI.softCard,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  flexWrap: "wrap",
                  borderColor: "rgba(211,160,40,0.48)",
                }}
              >
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ color: "#d3a028", fontWeight: 900 }}>
                    Você recebeu uma indicação para integrar a equipe GPV4
                  </div>
                  <div style={{ color: "rgba(242,242,242,0.78)" }}>
                    Crie sua senha com este mesmo e-mail para concluir seu primeiro acesso.
                  </div>
                </div>

                <a
                  className="gp-btn"
                  href={`/primeiro-acesso?email=${encodeURIComponent(publicUser.email)}`}
                  style={{ textDecoration: "none" }}
                >
                  Criar meu acesso de indicado
                </a>
              </div>
            )}

            <AgendaWelcome
              variant="PUBLIC"
              name={publicUser?.nome || publicUser?.email}
              missionsAnchor="agenda-missoes"
              videoUrl={welcomeConfig?.videoUrl ?? null}
              instagramUrl={welcomeConfig?.instagram_url ?? null}
              viewerKey={publicUser?.email ?? null}
            />

            <div style={{ ...UI.statGrid, marginTop: 8 }}>
              <div style={UI.statCard}>
                <div style={UI.statLabel}>Agendas públicas</div>
                <div style={UI.statValue}>{publicAgendaItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Missões ativas</div>
                <div style={UI.statValue}>{activeMissionItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Eventos ativos</div>
                <div style={UI.statValue}>{activeEventItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Leituras</div>
                <div style={UI.statValue}>{missaoData?.leituras ?? totalRead}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Downloads</div>
                <div style={UI.statValue}>{missaoData?.downloads ?? totalDownloads}</div>
              </div>
            </div>
          </div>
        </section>

          <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={UI.eyebrow}>Missões & evolução pública</div>
                <h2 style={{ margin: "6px 0 0", color: "#f2f2f2", fontSize: 24 }}>
                  Minha evolução
                </h2>
              </div>

              <button className="gp-btn" onClick={loadMissaoData} disabled={loadingMissaoData}>
                {loadingMissaoData ? "Atualizando..." : "Atualizar pontos"}
              </button>
            </div>

            <div style={UI.statGrid}>
              <div style={UI.statCard}>
                <div style={UI.statLabel}>Progresso total</div>
                <div style={UI.statValue}>{missaoData?.pontuacao ?? 0} de 300 pts</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Etapa atual</div>
                <div style={{ ...UI.statValue, fontSize: 20 }}>{currentProgressLabel}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Próxima etapa</div>
                <div style={{ ...UI.statValue, fontSize: 20 }}>
                  {missingPointsNextGoal > 0
                    ? `${nextProgressLabel} aos ${nextProgressPoints} pts`
                    : "Jornada concluída"}
                </div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Até a próxima etapa</div>
                <div style={UI.statValue}>{missingPointsNextGoal} pts</div>
              </div>
            </div>

            <div style={UI.statGrid}>
              <div style={UI.statCard}>
                <div style={UI.statLabel}>Leituras</div>
                <div style={UI.statValue}>{missaoData?.leituras ?? totalRead}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Ciências</div>
                <div style={UI.statValue}>{missaoData?.ciencias ?? totalAcknowledged}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Downloads</div>
                <div style={UI.statValue}>{missaoData?.downloads ?? totalDownloads}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Participações</div>
                <div style={UI.statValue}>{missaoData?.participacoes ?? totalParticipated}</div>
              </div>
            </div>

            <div style={{ ...UI.softCard, display: "grid", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ color: "#f2f2f2", fontWeight: 900, fontSize: 18 }}>
                    Etapas da sua jornada: 0 • 100 • 200 • 300 pontos
                  </div>
                  <div style={{ color: "rgba(242,242,242,0.66)", fontSize: 13, marginTop: 4 }}>
                    Cada ação válida e única vale 1 ponto. Acompanhe os materiais, confirme
                    suas ações e avance até a próxima etapa.
                  </div>
                </div>

                <span
                  style={{
                    ...UI.badgeBase,
                    color: "#d3a028",
                    background: "rgba(211,160,40,0.10)",
                    borderColor: "rgba(211,160,40,0.16)",
                  }}
                >
                  {missingPointsNextGoal > 0
                    ? `Faltam ${missingPointsNextGoal} pontos para alcançar ${nextProgressLabel}`
                    : "Você concluiu sua jornada"}
                </span>
              </div>

              <div
                style={{
                  height: 14,
                  width: "100%",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.07)",
                  overflow: "hidden",
                  border: "1px solid rgba(211,160,40,0.12)",
                }}
              >
                <div
                  style={{
                    width: `${missionProgressPercent}%`,
                    height: "100%",
                    background:
                      "linear-gradient(90deg, rgba(211,160,40,0.65), rgba(155,231,191,0.80))",
                    borderRadius: 999,
                    transition: "width 240ms ease",
                  }}
                />
              </div>

              <div style={{ color: "rgba(242,242,242,0.66)", fontSize: 13 }}>
                Você já percorreu <b>{missionProgressPercent}%</b> da sua jornada. Cada
                participação registrada representa mais um passo na construção desse caminho.
              </div>
            </div>

            {positiveFeedback && (
              <div
                role="status"
                style={{
                  padding: "14px 16px",
                  borderRadius: 16,
                  color: "#9be7bf",
                  background: "rgba(31,113,78,0.18)",
                  border: "1px solid rgba(155,231,191,0.28)",
                  fontWeight: 800,
                }}
              >
                {positiveFeedback}
              </div>
            )}

            {milestoneCelebration && (
              <div
                role="dialog"
                aria-label="Etapa alcançada"
                style={{
                  ...UI.softCard,
                  display: "grid",
                  gap: 10,
                  background:
                    "linear-gradient(135deg, rgba(211,160,40,0.18), rgba(31,113,78,0.22))",
                  borderColor: "rgba(155,231,191,0.34)",
                }}
              >
                <div style={{ color: "#9be7bf", fontWeight: 900, fontSize: 13 }}>
                  ETAPA ALCANÇADA
                </div>
                <div style={{ color: "#f2f2f2", fontWeight: 900, fontSize: 24 }}>
                  Parabéns! Você chegou a {milestoneCelebration.points} pontos.
                </div>
                <div style={{ color: "rgba(242,242,242,0.78)", lineHeight: 1.6 }}>
                  Você alcançou a etapa {milestoneCelebration.label}. Sua participação fortalece
                  nossa comunidade e faz parte desta caminhada.
                </div>
                <div>
                  <button className="gp-btn" onClick={() => setMilestoneCelebration(null)}>
                    Continuar minha jornada
                  </button>
                </div>
              </div>
            )}

            <div style={{ ...UI.softCard, display: "grid", gap: 14 }}>
              <div>
                <div style={{ color: "#f2f2f2", fontWeight: 900, fontSize: 18 }}>
                  Minhas conquistas
                </div>
                <div style={{ color: "rgba(242,242,242,0.66)", fontSize: 13, marginTop: 4 }}>
                  Selos simbólicos da sua participação. Eles reconhecem sua caminhada e não
                  acrescentam pontos.
                </div>
              </div>

              <div style={UI.statGrid}>
                {publicAchievements.map((achievement) => (
                  <div
                    key={achievement.title}
                    style={{
                      ...UI.statCard,
                      opacity: achievement.unlocked ? 1 : 0.58,
                      borderColor: achievement.unlocked
                        ? "rgba(155,231,191,0.30)"
                        : "rgba(211,160,40,0.12)",
                    }}
                  >
                    <div
                      style={{
                        color: achievement.unlocked ? "#9be7bf" : "rgba(242,242,242,0.50)",
                        fontSize: 12,
                        fontWeight: 900,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      {achievement.unlocked ? "Selo conquistado" : "Selo a conquistar"}
                    </div>
                    <div style={{ color: "#f2f2f2", fontSize: 17, fontWeight: 900, marginTop: 8 }}>
                      {achievement.title}
                    </div>
                    <div style={{ color: "rgba(242,242,242,0.66)", fontSize: 13, marginTop: 6 }}>
                      {achievement.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="agenda-missoes" style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={UI.eyebrow}>Agenda pública</div>
                <h2 style={{ margin: "6px 0 0", color: "#f2f2f2", fontSize: 24 }}>
                  Agenda, missões, eventos e anexos
                </h2>
              </div>

              <button className="gp-btn" onClick={loadAgendaPublica} disabled={loading}>
                {loading ? "Carregando..." : "Atualizar"}
              </button>
            </div>

            <div style={UI.statGrid}>
              <div style={UI.statCard}>
                <div style={UI.statLabel}>Hoje</div>
                <div style={UI.statValue}>{todayItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Em andamento</div>
                <div style={UI.statValue}>{inProgressItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Próximas</div>
                <div style={UI.statValue}>{upcomingItems.length}</div>
              </div>

              <div style={UI.statCard}>
                <div style={UI.statLabel}>Ciências</div>
                <div style={UI.statValue}>{missaoData?.ciencias ?? totalAcknowledged}</div>
              </div>
            </div>

            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por título ou descrição..."
              style={UI.input}
            />

            {error && (
              <div
                style={{
                  border: "1px solid rgba(255,107,107,0.22)",
                  background: "rgba(120,24,24,0.18)",
                  color: "#ffb0b0",
                  borderRadius: 16,
                  padding: 14,
                  fontWeight: 800,
                  lineHeight: 1.55,
                }}
              >
                {error}
              </div>
            )}

            {loading ? (
              <div style={{ color: "rgba(242,242,242,0.72)" }}>Carregando Agenda Pública…</div>
            ) : filteredItems.length === 0 ? (
              <div style={{ color: "rgba(242,242,242,0.72)" }}>
                Nenhuma agenda pública ativa encontrada no momento.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {filteredItems.map((row) => {
                  const derived = getDerivedStatus(row);
                  const assets = assetsByAgenda[row.id] ?? [];
                  const assetsLoading = !!assetsLoadingByAgenda[row.id];
                  const isOpen = openAgendaId === row.id;
                  const evaluation = evaluations[row.id] ?? getEmptyEvaluation();
                  const evaluationLevel = getEvaluationLevel(evaluation);

                  return (
                    <article
                      key={row.id}
                      style={{
                        ...UI.softCard,
                        display: "grid",
                        gap: 14,
                      }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "minmax(0, 1fr) auto",
                          gap: 14,
                          alignItems: "start",
                        }}
                      >
                        <div style={{ display: "grid", gap: 7, minWidth: 0 }}>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <span style={getAgendaContentTypeBadgeStyle(row)}>
                              {fmtAgendaContentTypeLabel(row)}
                            </span>
                          </div>

                          <h3
                            style={{
                              margin: 0,
                              color: "#f2f2f2",
                              fontSize: 22,
                              lineHeight: 1.25,
                            }}
                          >
                            {row.titulo ?? "Agenda sem título"}
                          </h3>

                          <div
                            style={{
                              display: "flex",
                              gap: 10,
                              flexWrap: "wrap",
                              color: "rgba(242,242,242,0.70)",
                              fontSize: 13,
                            }}
                          >
                            <span>
                              <b>Início:</b> {fmtDateTimeCompactBR(row.data_inicio)}
                            </span>
                            <span>
                              <b>Fim:</b> {fmtDateTimeCompactBR(row.data_fim)}
                            </span>
                          </div>

                          {row.descricao && (
                            <div
                              style={{
                                color: "rgba(242,242,242,0.82)",
                                lineHeight: 1.6,
                                fontSize: 14,
                                marginTop: 6,
                              }}
                            >
                              {row.descricao}
                            </div>
                          )}

                          {row.quantidade_alvo != null && row.unidade_alvo && (
                            <div
                              style={{
                                color: "#d4b05a",
                                fontWeight: 900,
                                fontSize: 14,
                              }}
                            >
                              Resultado esperado: {row.quantidade_alvo} {row.unidade_alvo}
                            </div>
                          )}
                        </div>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <span style={getStatusBadgeStyle(derived)}>
                            {fmtPublicStatusLabel(derived)}
                          </span>

                          <span style={getEvaluationBadgeStyle(evaluationLevel)}>
                            {fmtEvaluationLabel(evaluationLevel)}
                          </span>
                        </div>
                      </div>

                      <div style={UI.statGrid}>
                        <div style={UI.statCard}>
                          <div style={UI.statLabel}>Anexos</div>
                          <div style={UI.statValue}>{assets.length}</div>
                        </div>

                        <div style={UI.statCard}>
                          <div style={UI.statLabel}>Leitura</div>
                          <div style={{ ...UI.statValue, fontSize: 20 }}>
                            {evaluation.read || evaluation.opened ? "Lido" : "Pendente"}
                          </div>
                        </div>

                        <div style={UI.statCard}>
                          <div style={UI.statLabel}>Ciência</div>
                          <div style={{ ...UI.statValue, fontSize: 20 }}>
                            {evaluation.acknowledged ? "Confirmada" : "Pendente"}
                          </div>
                        </div>

                        <div style={UI.statCard}>
                          <div style={UI.statLabel}>Downloads</div>
                          <div style={UI.statValue}>{evaluation.downloads}</div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        {actionWarningByAgenda[row.id] && (
                          <div
                            style={{
                              width: "100%",
                              color: "#f0c45a",
                              fontSize: 13,
                              fontWeight: 800,
                              lineHeight: 1.5,
                            }}
                          >
                            {actionWarningByAgenda[row.id]}
                          </div>
                        )}

                        <button className="gp-btn" onClick={() => toggleAssets(row.id)}>
                          {isOpen ? "Ocultar anexos" : "Ver anexos"}
                        </button>

                        <button className="gp-btn" onClick={() => void markRead(row.id)}>
                          {evaluation.read ? "Lido" : "Marcar como lido"}
                        </button>

                        <button className="gp-btn" onClick={() => void markAcknowledged(row.id)}>
                          {evaluation.acknowledged ? "Ciência confirmada" : "Confirmar ciência"}
                        </button>

                        <button className="gp-btn" onClick={() => void markParticipated(row.id)}>
                          {evaluation.participated ? "Participação registrada" : "Registrar participação"}
                        </button>
                      </div>

                      {isOpen && (
                        <div
                          style={{
                            borderTop: "1px solid rgba(211,160,40,0.10)",
                            paddingTop: 14,
                            display: "grid",
                            gap: 12,
                          }}
                        >
                          <div style={{ fontWeight: 900, color: "#f2f2f2" }}>
                            📎 Anexos públicos
                          </div>

                          {assetsLoading ? (
                            <div style={{ color: "rgba(242,242,242,0.72)" }}>
                              Carregando anexos…
                            </div>
                          ) : assets.length === 0 ? (
                            <div style={{ color: "rgba(242,242,242,0.72)" }}>
                              Nenhum anexo público disponível para esta agenda.
                            </div>
                          ) : (
                            <div style={{ display: "grid", gap: 10 }}>
                              {assets.map((asset) => (
                                <div
                                  key={asset.id}
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: "minmax(0, 1fr) auto",
                                    gap: 14,
                                    alignItems: "center",
                                    padding: "14px 16px",
                                    borderRadius: 16,
                                    border: "1px solid rgba(211,160,40,0.12)",
                                    background: "rgba(4,18,15,0.44)",
                                  }}
                                >
                                  <div style={{ minWidth: 0 }}>
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 10,
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      <span style={{ fontSize: 18 }}>
                                        {getAssetKindIcon(asset)}
                                      </span>

                                      <div
                                        style={{
                                          fontWeight: 900,
                                          color: "#f2f2f2",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                          minWidth: 0,
                                        }}
                                        title={asset.file_name}
                                      >
                                        {asset.file_name}
                                      </div>
                                    </div>

                                    <div
                                      style={{
                                        display: "flex",
                                        gap: 10,
                                        flexWrap: "wrap",
                                        marginTop: 8,
                                        fontSize: 12,
                                        color: "rgba(242,242,242,0.66)",
                                      }}
                                    >
                                      <span
                                        style={{
                                          ...UI.badgeBase,
                                          color: "#d3a028",
                                          background: "rgba(211,160,40,0.10)",
                                          borderColor: "rgba(211,160,40,0.16)",
                                          padding: "4px 10px",
                                        }}
                                      >
                                        {getAssetKind(asset)}
                                      </span>
                                      <span>{asset.file_type || "application/octet-stream"}</span>
                                      <span>{fmtDateTimeCompactBR(asset.created_at)}</span>
                                    </div>
                                  </div>

                                  <div
                                    style={{
                                      display: "flex",
                                      gap: 10,
                                      flexWrap: "wrap",
                                      justifyContent: "flex-end",
                                    }}
                                  >
                                    <button
                                      className="gp-btn"
                                      onClick={() => onOpenAsset(asset)}
                                      disabled={assetOpeningId === asset.id}
                                    >
                                      {assetOpeningId === asset.id ? "Abrindo..." : "Abrir anexo"}
                                    </button>

                                    <button
                                      className="gp-btn"
                                      onClick={() => onDownloadAsset(asset)}
                                      disabled={assetDownloadingId === asset.id}
                                    >
                                      {assetDownloadingId === asset.id ? "Baixando..." : "Baixar anexo"}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
