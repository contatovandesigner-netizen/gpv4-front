
// src/pages/AgendaAdmin.tsx

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { registrarDownloadMaterial } from "../lib/missoes";
import UserContextBar from "../components/UserContextBar";
import AgendaWelcome from "../components/AgendaWelcome";
import AgendaWelcomeManager from "../components/AgendaWelcomeManager";
import { loadAgendaWelcome, type ResolvedAgendaWelcome } from "../lib/agendaWelcome";

type RoleRow = { role: string; status: string };

type AccessLevel = "PUBLIC" | "RESTRICTED";
type DerivedStatus = "TODAY" | "IN_PROGRESS" | "UPCOMING" | "OVERDUE" | "ARCHIVED" | "UNSCHEDULED";
type PeriodFilter = "ALL" | "TODAY" | "NEXT_7" | "NEXT_30";
type AgendaCommandType = "AGENDA" | "MISSAO" | "EVENTO" | "COMUNICADO" | "META" | "OBJETIVO";

const AGENDA_COMMAND_CLASSIFICATION: Record<
  AgendaCommandType,
  { tipo: AgendaCommandType; pasta: string | null }
> = {
  AGENDA: { tipo: "AGENDA", pasta: null },
  MISSAO: { tipo: "MISSAO", pasta: null },
  EVENTO: { tipo: "EVENTO", pasta: null },
  COMUNICADO: { tipo: "COMUNICADO", pasta: null },
  META: { tipo: "META", pasta: null },
  OBJETIVO: { tipo: "OBJETIVO", pasta: null },
};

type AgendaRow = {
  id: string;
  titulo: string | null;
  descricao: string | null;
  tipo?: string | null;
  pasta?: string | null;
  quantidade_alvo?: number | null;
  unidade_alvo?: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: string | null;
  status_operacional?: DerivedStatus | null;
  access_level: AccessLevel | null;
  retention_mode: "DELETABLE" | "ARCHIVE_ONLY" | null;
  archived_at: string | null;
  archived_by: string | null;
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
  asset_count?: number | null;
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


type ReceiptAction = "READ_CONFIRM" | "SCIENCE_CONFIRM";

type AgendaReceiptFlags = {
  readConfirmedAt: string | null;
  acknowledgedConfirmedAt: string | null;
};

type AgendaAdminSignals = {
  totalAgendaViews: number;
  totalAssetOpens: number;
  totalAssetDownloads: number;
  totalReadConfirmations: number;
  totalScienceConfirmations: number;
  lastConsumptionAt: string | null;
  logsByAgenda: Record<string, { views: number; opens: number; downloads: number; lastAt: string | null }>;
  receiptsByAgenda: Record<string, { reads: number; sciences: number; lastAt: string | null }>;
};

type MissaoData = {
  pontuacao: number;
  nivel: number;
  status: string;
  apto: boolean;
  semaforo: string | null;
  totalInteracoesAgenda: number;
  totalLeituras: number;
  totalCiencia: number;
  totalDownload: number;
  totalVisualizacao: number;
  totalScoreOperacional: number;
  totalCadastros30d: number;
  totalProducao30d: number;
  diasSemProduzir: number | null;
  comparativoPosIndicacao: string | null;
  tempoCasaDias: number | null;
};

const MAX_FILES_PER_UPLOAD = 10;
const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const AGENDA_PAGE_SIZE = 25;
const MAX_PROGRESS_POINTS = 300;
const PROGRESS_MILESTONES = [0, 50, 100, 150, 200, 250, 300] as const;

const ALLOWED_EXTENSIONS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "mp4",
  "mov",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
] as const;

const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_EXTENSIONS);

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
    maxWidth: 780,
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
    fontSize: "clamp(20px, 2.1vw, 26px)",
    fontWeight: 900,
    lineHeight: 1.08,
    minWidth: 0,
    overflowWrap: "anywhere" as const,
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
  textarea: {
    width: "100%",
    minHeight: 120,
    padding: "14px",
    borderRadius: 16,
    border: "1px solid rgba(211,160,40,0.16)",
    background: "rgba(2,14,12,0.62)",
    color: "#f2f2f2",
    outline: "none",
    resize: "vertical" as const,
    boxSizing: "border-box" as const,
  },
  tableWrap: {
    width: "100%",
    overflowX: "auto" as const,
    borderRadius: 18,
    border: "1px solid rgba(211,160,40,0.12)",
    background: "rgba(4,18,15,0.44)",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    minWidth: 980,
  },
  th: {
    textAlign: "left" as const,
    padding: "14px 14px",
    fontSize: 13,
    color: "#d3a028",
    borderBottom: "1px solid rgba(211,160,40,0.14)",
    whiteSpace: "nowrap" as const,
  },
  td: {
    padding: "14px 14px",
    borderBottom: "1px solid rgba(211,160,40,0.08)",
    verticalAlign: "top" as const,
    color: "#f2f2f2",
    fontSize: 14,
  },
};

function toISOOrNull(dtLocal: string): string | null {
  if (!dtLocal) return null;
  const d = new Date(dtLocal);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function buildISOFromDateAndHour(dateValue: string, hourValue: string, fallbackToEndOfDay = false): string | null {
  if (!dateValue) return null;
  const normalizedHour = hourValue?.trim() || (fallbackToEndOfDay ? "23:59" : "00:00");
  return toISOOrNull(`${dateValue}T${normalizedHour}`);
}

function fmtDateTimeCompactBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const date = fmtDateBR(iso);
  const time = fmtTimeBR(iso);
  if (date === "-" && time === "-") return "-";
  if (time === "-") return date;
  return `${date} às ${time}`;
}

type AgendaAccessMode =
  | "PUBLIC_VISITOR"
  | "AUTHENTICATED_PUBLIC"
  | "INDICATED_OPERATIONAL"
  | "FOLDER_COORDINATOR"
  | "SUPERIOR";

const SUPERIOR_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;

const OPERATIONAL_TERRITORY_ROLES = ["ASSESSOR", "COLABORADOR", "APOIADOR"] as const;

const TERRITORY_COORDINATOR_ROLES = [
  "COORDENADOR DE TERRITORIO",
  "COORD TERRITORIO",
  "COORD_TERRITORIO",
] as const;

const AGENDA_GOVERNANCE_ROLES = [
  ...SUPERIOR_ROLES,
  "COORDENADOR DE COMUNICACAO",
  "COORDENADOR DE AGENDA E EVENTOS",
] as const;

const FOLDER_COORDINATOR_ROLES = [
  "COORDENADOR DE COMUNICACAO",
  "COORDENADOR DE AGENDA E EVENTOS",
  "COORDENADOR DE MIDIAS DIGITAIS",
  "COORDENADOR DE MATERIAIS DIGITAIS",
  "COORDENADOR DE TERRITORIO",
  "COORDENADOR DE CADASTROS",
  "COORDENADOR DE MOBILIZACAO",
  "COORDENADOR DE LOGISTICA",
  "COORDENADOR DE OPERACOES DE CAMPO",
  "COORDENADOR JURIDICO",
  "COORDENADOR CONTABIL FINANCEIRO",
  "COORDENADOR DE AUDITORIA E CONTROLE",
] as const;

function normalizeRole(r: string) {
  return (r ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function hasAnyRole(userRoles: string[], allowed: readonly string[]) {
  const allowedNormalized = new Set(allowed.map((r) => normalizeRole(r)));
  return userRoles.map((r) => normalizeRole(r)).some((r) => allowedNormalized.has(r));
}

function getAgendaAccessMode(roles: string[], isPublicMode: boolean): AgendaAccessMode {
  if (isPublicMode) return "PUBLIC_VISITOR";
  if (hasAnyRole(roles, SUPERIOR_ROLES)) return "SUPERIOR";
  if (hasAnyRole(roles, FOLDER_COORDINATOR_ROLES)) return "FOLDER_COORDINATOR";
  if (hasAnyRole(roles, OPERATIONAL_TERRITORY_ROLES)) return "INDICATED_OPERATIONAL";
  return "AUTHENTICATED_PUBLIC";
}

function getAgendaUserExperienceCopy(mode: AgendaAccessMode) {
  if (mode === "SUPERIOR") {
    return {
      eyebrow: "Suas prioridades",
      title: "Agenda, Missões e Eventos",
      description:
        "Acompanhe as ações em andamento, identifique o que precisa da sua atenção e tome decisões com segurança.",
    };
  }

  if (mode === "FOLDER_COORDINATOR") {
    return {
      eyebrow: "Sua coordenação",
      title: "Agenda, Missões e Eventos",
      description:
        "Acompanhe os compromissos da sua área, organize as próximas entregas e mantenha sua equipe alinhada.",
    };
  }

  if (mode === "INDICATED_OPERATIONAL") {
    return {
      eyebrow: "Sua participação",
      title: "Agenda, Missões e Eventos",
      description:
        "Veja seus próximos compromissos, consulte os materiais e confirme as ações que você realizou.",
    };
  }

  return {
    eyebrow: "Sua agenda",
    title: "Agenda, Missões e Eventos",
    description:
      "Acompanhe as próximas ações, consulte os materiais disponíveis e mantenha-se informado.",
  };
}

function canReadRestrictedAgenda(mode: AgendaAccessMode) {
  return mode === "SUPERIOR" || mode === "FOLDER_COORDINATOR" || mode === "INDICATED_OPERATIONAL";
}

function canAccessTerritoriosByMode(mode: AgendaAccessMode, roles: string[]) {
  if (mode === "PUBLIC_VISITOR" || mode === "AUTHENTICATED_PUBLIC") return false;
  if (mode === "SUPERIOR") return false;
  if (mode === "INDICATED_OPERATIONAL") return hasAnyRole(roles, OPERATIONAL_TERRITORY_ROLES);
  return hasAnyRole(roles, TERRITORY_COORDINATOR_ROLES);
}

function canGovernAgendaByMode(mode: AgendaAccessMode, roles: string[]) {
  if (mode === "PUBLIC_VISITOR" || mode === "AUTHENTICATED_PUBLIC") return false;
  if (mode === "SUPERIOR") return true;
  return hasAnyRole(roles, AGENDA_GOVERNANCE_ROLES);
}

function canArchiveAgenda(row: AgendaRow, roles: string[]) {
  if (!row) return false;
  const isPrivileged = hasAnyRole(roles, ["CIO", "CIO_ADJ", "COORD_GERAL"]);
  if (!isPrivileged) return false;
  return true;
}

type GovernanceMode = "FULL_EDIT" | "ATTACH_ONLY" | "LOCKED";

function canGovernAgenda(roles: string[], isPublicMode: boolean) {
  if (isPublicMode) return false;
  return hasAnyRole(roles, ["CIO", "CIO_ADJ", "COORD_GERAL", "COORDENADOR DE COMUNICACAO"]);
}

function getAgendaGovernanceMode(row: AgendaRow, roles: string[], isPublicMode: boolean, now: Date): GovernanceMode {
  if (!canGovernAgenda(roles, isPublicMode)) return "LOCKED";
  const derived = getDerivedStatus(row, now);
  if (derived === "UPCOMING") return "FULL_EDIT";
  if (derived === "TODAY" || derived === "IN_PROGRESS") return "ATTACH_ONLY";
  return "LOCKED";
}

function canEditAgenda(row: AgendaRow, roles: string[], isPublicMode: boolean, now: Date) {
  return getAgendaGovernanceMode(row, roles, isPublicMode, now) === "FULL_EDIT";
}

function canAttachAgenda(row: AgendaRow, roles: string[], isPublicMode: boolean, now: Date) {
  const mode = getAgendaGovernanceMode(row, roles, isPublicMode, now);
  return mode === "FULL_EDIT" || mode === "ATTACH_ONLY";
}

function canAttachAssetsToAgenda(row: AgendaRow, roles: string[], isPublicMode: boolean, now: Date) {
  return canAttachAgenda(row, roles, isPublicMode, now);
}

function fmtGovernanceModeLabel(mode: GovernanceMode) {
  if (mode === "FULL_EDIT") return "EDIÇÃO LIBERADA";
  if (mode === "ATTACH_ONLY") return "SOMENTE ANEXOS";
  return "TRAVADA";
}

function getGovernanceModeHelp(row: AgendaRow, roles: string[], isPublicMode: boolean, now: Date) {
  if (!canGovernAgenda(roles, isPublicMode)) {
    return "Sem permissão de governança para editar esta agenda.";
  }

  const derived = getDerivedStatus(row, now);

  if (derived === "UPCOMING") {
    return "Agenda futura: governança liberada para edição estrutural e anexos.";
  }

  if (derived === "TODAY") {
    return "Agenda de hoje: estrutura travada; permitido somente anexar material complementar.";
  }

  if (derived === "IN_PROGRESS") {
    return "Agenda em andamento: estrutura travada; permitido somente anexar material complementar.";
  }

  if (derived === "OVERDUE") {
    return "Agenda vencida: edição travada. Permitido apenas arquivar/remover da operação conforme governança.";
  }

  if (derived === "ARCHIVED") {
    return "Agenda arquivada: item totalmente travado para edição e anexos.";
  }

  return "Agenda sem data: item travado até definição operacional válida.";
}

function getGovernanceBadgeStyle(mode: GovernanceMode) {
  if (mode === "FULL_EDIT") {
    return {
      ...UI.badgeBase,
      color: "#9be7bf",
      background: "rgba(42, 136, 84, 0.16)",
      borderColor: "rgba(91, 191, 130, 0.22)",
    };
  }

  if (mode === "ATTACH_ONLY") {
    return {
      ...UI.badgeBase,
      color: "#8fe4ff",
      background: "rgba(55, 122, 160, 0.18)",
      borderColor: "rgba(103, 186, 224, 0.26)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#d9d9d9",
    background: "rgba(255,255,255,0.06)",
    borderColor: "rgba(255,255,255,0.10)",
  };
}

function fmtAccessLabel(v: AccessLevel | null | undefined) {
  if (v === "RESTRICTED") return "RESTRITA";
  if (v === "PUBLIC") return "PÚBLICA";
  return "-";
}

function getAgendaCommandLabel(row: AgendaRow) {
  const tipo = String(row.tipo ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();

  if (tipo === "MISSAO") return "MISS\u00c3O";
  if (tipo === "EVENTO") return "EVENTO";
  if (tipo === "COMUNICADO") return "COMUNICADO";
  if (tipo === "META") return "META";
  if (tipo === "OBJETIVO") return "OBJETIVO";
  return "AGENDA";
}

function getAgendaCommandBadgeStyle(row: AgendaRow) {
  const label = getAgendaCommandLabel(row);
  const missionOrEvent = label === "MISS\u00c3O" || label === "EVENTO";

  return {
    ...UI.badgeBase,
    width: "fit-content",
    color: missionOrEvent ? "#9be7bf" : "#ffd58a",
    background: missionOrEvent ? "rgba(42, 136, 84, 0.16)" : "rgba(160, 115, 19, 0.16)",
    borderColor: missionOrEvent ? "rgba(91, 191, 130, 0.22)" : "rgba(211,160,40,0.24)",
  };
}

function fmtDateTimeBR(iso: string | null | undefined) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR");
}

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

function safeDownloadName(fileName: string | null | undefined) {
  const base = (fileName ?? "arquivo").trim();
  return base.length ? base : "arquivo";
}

function extFromName(name: string) {
  const idx = name.lastIndexOf(".");
  if (idx <= 0) return "";
  return name.slice(idx + 1).toLowerCase();
}

function sanitizePathSegment(s: string) {
  return (s ?? "")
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
    i++;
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
      errors.push(
        `Arquivo "${file.name}" bloqueado: extensão não permitida. Permitidos: ${ALLOWED_EXTENSIONS.join(", ")}.`
      );
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push(
        `Arquivo "${file.name}" bloqueado: tamanho ${formatBytes(file.size)} acima do limite de ${MAX_FILE_SIZE_MB} MB.`
      );
      continue;
    }

    validFiles.push(file);
  }

  return { validFiles, errors };
}

function getDateOnlyParts(d: Date) {
  return {
    y: d.getFullYear(),
    m: d.getMonth(),
    day: d.getDate(),
  };
}

function isSameDay(a: Date, b: Date) {
  const aa = getDateOnlyParts(a);
  const bb = getDateOnlyParts(b);
  return aa.y === bb.y && aa.m === bb.m && aa.day === bb.day;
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

function isHistoricalAgenda(row: AgendaRow, now: Date) {
  if (typeof row.is_historical === "boolean") return row.is_historical;
  if (row.archived_at) return true;
  const end = getRowEndDate(row);
  if (!end) return false;
  return end.getTime() < now.getTime();
}

function getDerivedStatus(row: AgendaRow, now: Date): DerivedStatus {
  void now;

  if (row.status_operacional) {
    return row.status_operacional;
  }

  if (row.archived_at) return "ARCHIVED";

  if (row.is_in_progress || row.is_in_progress_open_end) return "IN_PROGRESS";
  if (row.starts_today) return "TODAY";
  if (row.is_upcoming) return "UPCOMING";
  if (row.is_overdue) return "OVERDUE";
  if (row.is_unscheduled) return "UNSCHEDULED";

  const start = getRowStartDate(row);
  const end = getRowEndDate(row);

  if (start && isSameDay(start, new Date())) return "TODAY";
  if (start && end && start.getTime() <= Date.now() && end.getTime() >= Date.now()) return "IN_PROGRESS";
  if (start && !end && start.getTime() <= Date.now()) return "IN_PROGRESS";
  if (start && start.getTime() > Date.now()) return "UPCOMING";
  if (end && end.getTime() < Date.now()) return "OVERDUE";

  return "UNSCHEDULED";
}

function fmtDerivedStatusLabel(status: DerivedStatus) {
  if (status === "TODAY") return "HOJE";
  if (status === "IN_PROGRESS") return "EM ANDAMENTO";
  if (status === "UPCOMING") return "PRÓXIMO";
  if (status === "OVERDUE") return "VENCIDO";
  if (status === "ARCHIVED") return "ARQUIVADO";
  return "SEM DATA";
}

function getDerivedStatusBadgeStyle(status: DerivedStatus) {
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

  if (status === "OVERDUE") {
    return {
      ...UI.badgeBase,
      color: "#ffb0b0",
      background: "rgba(120,24,24,0.24)",
      borderColor: "rgba(255,107,107,0.24)",
    };
  }

  if (status === "ARCHIVED") {
    return {
      ...UI.badgeBase,
      color: "#d9d9d9",
      background: "rgba(255,255,255,0.06)",
      borderColor: "rgba(255,255,255,0.10)",
    };
  }

  return {
    ...UI.badgeBase,
    color: "#cfd7df",
    background: "rgba(100,114,131,0.16)",
    borderColor: "rgba(160,176,196,0.16)",
  };
}



function getPeriodRange(period: PeriodFilter, now: Date) {
  if (period === "ALL") return null;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (period === "TODAY") {
    return { startIso: startOfToday.toISOString(), endIso: endOfToday.toISOString() };
  }

  const end = new Date(endOfToday);
  end.setDate(end.getDate() + (period === "NEXT_7" ? 7 : 30));
  return { startIso: startOfToday.toISOString(), endIso: end.toISOString() };
}

function normalizeSearchTerm(term: string) {
  return term.replace(/[,%]/g, " ").trim();
}

function applyAgendaBaseFilters<T>(
  query: T,
  options: {
    accessFilter: "ALL" | AccessLevel;
    periodFilter: PeriodFilter;
    searchTerm: string;
  }
) {
  let next: any = query;

  if (options.accessFilter !== "ALL") {
    next = next.eq("access_level", options.accessFilter);
  }

  const range = getPeriodRange(options.periodFilter, new Date());
  if (range) {
    next = next.gte("data_inicio", range.startIso).lte("data_inicio", range.endIso);
  }

  const normalizedTerm = normalizeSearchTerm(options.searchTerm);
  if (normalizedTerm) {
    next = next.or(`titulo.ilike.%${normalizedTerm}%,descricao.ilike.%${normalizedTerm}%`);
  }

  return next as T;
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

function getStatusBadgeStyle(status: string | null | undefined) {
  const normalized = (status ?? "").trim().toUpperCase();

  if (normalized === "ATIVO" || normalized === "ACTIVE") {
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

function fmtMissaoStatus(status: string | null | undefined) {
  const normalized = String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  if (!normalized || normalized === "INICIANTE") return "Iniciante";
  if (normalized === "ENGAJADO") return "Engajado";
  if (normalized === "FORTE ENGAJAMENTO") return "Forte engajamento";
  if (normalized === "APTO INDICACAO") return "Apto para análise";

  return normalized.charAt(0) + normalized.slice(1).toLowerCase();
}

function fmtProgressStatus(status: string | null | undefined, points: number | null | undefined) {
  const normalized = String(status ?? "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  if (normalized) return fmtMissaoStatus(normalized);

  const safePoints = Math.max(0, Number(points ?? 0));
  if (safePoints >= 300) return "Apto indicação";
  if (safePoints >= 250) return "Pré triagem";
  if (safePoints >= 200) return "Líder voluntário";
  if (safePoints >= 150) return "Forte engajamento";
  if (safePoints >= 100) return "Comprometido";
  if (safePoints >= 50) return "Engajado";
  return "Iniciante";
}

function getNextProgressMilestone(points: number | null | undefined) {
  const safePoints = Math.max(0, Number(points ?? 0));
  return PROGRESS_MILESTONES.find((milestone) => milestone > safePoints) ?? MAX_PROGRESS_POINTS;
}

function getMissingPoints(points: number | null | undefined) {
  const safePoints = Math.max(0, Number(points ?? 0));
  if (safePoints >= MAX_PROGRESS_POINTS) return 0;
  return Math.max(0, getNextProgressMilestone(safePoints) - safePoints);
}

function getNextProgressLabel(points: number | null | undefined) {
  const next = getNextProgressMilestone(points);

  if (next >= 300) return "APTO_INDICACAO";
  if (next >= 250) return "PRE_TRIAGEM";
  if (next >= 200) return "LIDER_VOLUNTARIO";
  if (next >= 150) return "FORTE_ENGAJAMENTO";
  if (next >= 100) return "COMPROMETIDO";
  if (next >= 50) return "ENGAJADO";
  return "INICIANTE";
}

function formatMetricNumber(value: number | null | undefined) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return String(n);
}

function diffDaysFromNow(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 0) return 0;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

function fmtTempoCasa(dias: number | null | undefined) {
  if (dias == null) return "AGUARDANDO HISTÓRICO";
  if (dias === 0) return "Hoje";
  if (dias === 1) return "1 dia";
  return `${dias} dias`;
}

function fmtSituacaoOperacional(value: string | null | undefined) {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (!normalized || normalized === "SEM DADO" || normalized === "NULL") return "AGUARDANDO HISTÓRICO";
  const labels: Record<string, string> = {
    EM_ADAPTACAO: "Em adaptação",
    SEM_OPORTUNIDADE: "Sem oportunidade",
    VERDE: "Verde",
    AMARELO: "Amarelo",
    VERMELHO: "Vermelho",
  };
  return labels[normalized] ?? normalized.replaceAll("_", " ");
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


function getEmptyReceiptFlags(): AgendaReceiptFlags {
  return {
    readConfirmedAt: null,
    acknowledgedConfirmedAt: null,
  };
}

function getEmptyAdminSignals(): AgendaAdminSignals {
  return {
    totalAgendaViews: 0,
    totalAssetOpens: 0,
    totalAssetDownloads: 0,
    totalReadConfirmations: 0,
    totalScienceConfirmations: 0,
    lastConsumptionAt: null,
    logsByAgenda: {},
    receiptsByAgenda: {},
  };
}

function normalizeAgendaLogEvent(value: unknown) {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

function maxIsoDate(a: string | null, b: string | null) {
  if (!a) return b;
  if (!b) return a;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

function normalizeReceiptAction(value: unknown): ReceiptAction | null {
  const normalized = String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  if (!normalized) return null;
  if (["READ_CONFIRM", "READ", "LEITURA", "READ_CONFIRMATION", "CONFIRMED_READ"].includes(normalized)) return "READ_CONFIRM";
  if (["SCIENCE_CONFIRM", "ACK", "ACKNOWLEDGED", "ACKNOWLEDGE", "CIENCIA", "CIÊNCIA", "AWARENESS", "CONFIRMED_ACKNOWLEDGEMENT"].includes(normalized)) {
    return "SCIENCE_CONFIRM";
  }
  return null;
}

function pickReceiptTimestamp(row: Record<string, any>): string | null {
  const candidates = [
    row.confirmed_at,
    row.acknowledged_at,
    row.read_at,
    row.created_at,
    row.updated_at,
  ];

  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value;
  }

  return null;
}

function reduceReceiptRows(rows: Record<string, any>[]): Record<string, AgendaReceiptFlags> {
  const acc: Record<string, AgendaReceiptFlags> = {};

  for (const row of rows) {
    const agendaId = String(row.agenda_id ?? row.agendaId ?? "").trim();
    if (!agendaId) continue;

    const kind = normalizeReceiptAction(
      row.receipt_type ?? row.confirmation_type ?? row.kind ?? row.type ?? row.action_type ?? row.action
    );
    if (!kind) continue;

    const timestamp = pickReceiptTimestamp(row);
    const current = acc[agendaId] ?? getEmptyReceiptFlags();

    if (kind === "READ_CONFIRM") {
      current.readConfirmedAt = timestamp;
    }

    if (kind === "SCIENCE_CONFIRM") {
      current.acknowledgedConfirmedAt = timestamp;
    }

    acc[agendaId] = current;
  }

  return acc;
}

type AssetListProps = {
  agendaId: string;
  agendaTitle: string | null;
  governanceMode: GovernanceMode;
  governanceHelp: string;
  assets: AgendaAssetRow[];
  assetsLoading: boolean;
  isPublicMode: boolean;
  canPostAgenda: boolean;
  canAttachAssets: boolean;
  canDeleteOrArchiveAsset: boolean;
  uploading: boolean;
  uploadMsg: string | null;
  assetActionBusy: string | null;
  assetDownloadingId: string | null;
  assetOpeningId: string | null;
  onRefresh: (agendaId: string) => Promise<void>;
  onOpenPicker: (pickerId: string) => void;
  onAddAssets: (agendaId: string, files: File[]) => Promise<void>;
  onArchive: (assetId: string, archive: boolean) => Promise<void>;
  onDownload: (asset: AgendaAssetRow) => Promise<void>;
  onOpen: (asset: AgendaAssetRow) => Promise<void>;
  setUploadMsg: React.Dispatch<React.SetStateAction<string | null>>;
};

function AssetListPanel({
  agendaId,
  agendaTitle,
  governanceMode,
  governanceHelp,
  assets,
  assetsLoading,
  isPublicMode,
  canPostAgenda,
  canAttachAssets,
  canDeleteOrArchiveAsset,
  uploading,
  uploadMsg,
  assetActionBusy,
  assetDownloadingId,
  assetOpeningId,
  onRefresh,
  onOpenPicker,
  onAddAssets,
  onArchive,
  onDownload,
  onOpen,
  setUploadMsg,
}: AssetListProps) {
  const pickerId = `asset-picker-${agendaId}`;

  return (
    <div style={{ ...UI.softCard, padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontWeight: 900, color: "#f2f2f2" }}>📎 Anexos da postagem</div>
          <div style={{ color: "rgba(242,242,242,0.68)", fontSize: 12 }}>
            {agendaTitle ?? "Agenda"} • {assetsLoading ? "carregando..." : `${assets.length} arquivo(s)`}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button className="gp-btn" onClick={() => onRefresh(agendaId)} disabled={assetsLoading}>
            {assetsLoading ? "Atualizando..." : "Atualizar"}
          </button>

          {!isPublicMode && canPostAgenda && canAttachAssets && (
            <>
              <input
                id={pickerId}
                type="file"
                multiple
                style={{ display: "none" }}
                onChange={async (e) => {
                  const original = e.target.files ? Array.from(e.target.files) : [];
                  const { validFiles, errors } = validateFiles(original);

                  if (errors.length > 0) {
                    setUploadMsg(errors.join(" "));
                  } else if (validFiles.length > 0) {
                    setUploadMsg(`${validFiles.length} arquivo(s) validado(s) com sucesso. Iniciando envio...`);
                  }

                  if (validFiles.length > 0) {
                    await onAddAssets(agendaId, validFiles);
                  }

                  e.currentTarget.value = "";
                }}
                disabled={uploading}
              />

              <button className="gp-btn" onClick={() => onOpenPicker(pickerId)} disabled={uploading}>
                {uploading ? "Enviando..." : "Anexar material"}
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={getGovernanceBadgeStyle(governanceMode)}>{fmtGovernanceModeLabel(governanceMode)}</span>
          <span style={{ color: "rgba(242,242,242,0.62)", fontSize: 12, lineHeight: 1.6 }}>
            Permitidos: <b>{ALLOWED_EXTENSIONS.join(", ")}</b> • Limite: <b>{MAX_FILE_SIZE_MB} MB</b> por arquivo • Máximo:{" "}
            <b>{MAX_FILES_PER_UPLOAD}</b> por envio
          </span>
        </div>
        <div style={{ color: "rgba(242,242,242,0.56)", fontSize: 12 }}>{governanceHelp}</div>
      </div>

      {uploadMsg && (
        <div style={{ marginTop: 10, color: "#d4b05a", fontWeight: 800, fontSize: 12 }}>{uploadMsg}</div>
      )}

      {assetsLoading && (
        <div style={{ marginTop: 16, color: "rgba(242,242,242,0.72)" }}>Carregando anexos…</div>
      )}

      {!assetsLoading && assets.length === 0 && (
        <div style={{ marginTop: 16, color: "rgba(242,242,242,0.72)" }}>Nenhum anexo ativo encontrado para este item.</div>
      )}

      {!assetsLoading && assets.length > 0 && (
        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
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
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 18 }}>{getAssetKindIcon(asset)}</span>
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
                  <span>{fmtDateTimeBR(asset.created_at)}</span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <button className="gp-btn" onClick={() => onOpen(asset)} disabled={assetOpeningId === asset.id}>
                  {assetOpeningId === asset.id ? "Abrindo..." : "Abrir"}
                </button>

                <button className="gp-btn" onClick={() => onDownload(asset)} disabled={assetDownloadingId === asset.id}>
                  {assetDownloadingId === asset.id ? "Baixando..." : "Baixar"}
                </button>

                {!isPublicMode && canDeleteOrArchiveAsset && (
                  <button
                    className="gp-btn"
                    onClick={() => onArchive(asset.id, true)}
                    disabled={assetActionBusy === asset.id}
                    style={{ opacity: 0.95 }}
                  >
                    {assetActionBusy === asset.id ? "Processando..." : "Arquivar"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 12, color: "rgba(242,242,242,0.54)", fontSize: 12 }}>
        Fonte: <b>gp.gp_agenda_assets</b> + bucket <b>gp-materials</b>.
      </div>
    </div>
  );
}

type AgendaAdminProps = {
  focusAgendaId?: string | null;
};

export default function AgendaAdmin({ focusAgendaId = null }: AgendaAdminProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const modoNovo = useMemo(() => {
    const sp = new URLSearchParams(location.search);
    return sp.get("modo") === "novo";
  }, [location.search]);

  const normalizedFocusAgendaId = useMemo(() => {
    const value = String(focusAgendaId ?? "").trim();
    return value.length > 0 ? value : null;
  }, [focusAgendaId]);

  const [loading, setLoading] = useState(true);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [roles, setRoles] = useState<string[]>([]);
  const [items, setItems] = useState<AgendaRow[]>([]);
  const [q, setQ] = useState("");
  const [showHistorical, setShowHistorical] = useState(false);

  const [accessFilter, setAccessFilter] = useState<"ALL" | AccessLevel>("ALL");
  const [derivedFilter, setDerivedFilter] = useState<"ALL" | DerivedStatus>("ALL");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("ALL");
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [batchBusy, setBatchBusy] = useState(false);

  const [isPublicMode, setIsPublicMode] = useState<boolean>(false);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [horaFim, setHoraFim] = useState("");
  const [accessLevel, setAccessLevel] = useState<AccessLevel | null>("PUBLIC");
  const [commandType, setCommandType] = useState<AgendaCommandType>("AGENDA");
  const [quantidadeAlvo, setQuantidadeAlvo] = useState("");
  const [unidadeAlvo, setUnidadeAlvo] = useState("");

  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [receiptMessageByAgenda, setReceiptMessageByAgenda] = useState<Record<string, string>>({});
  const [openedAssetIdsByAgenda, setOpenedAssetIdsByAgenda] = useState<Record<string, string[]>>({});
  const [downloadedAssetIdsByAgenda, setDownloadedAssetIdsByAgenda] = useState<Record<string, string[]>>({});

  const [openAgendaId, setOpenAgendaId] = useState<string | null>(null);
  const [assetsByAgenda, setAssetsByAgenda] = useState<Record<string, AgendaAssetRow[]>>({});
  const [assetsLoadingByAgenda, setAssetsLoadingByAgenda] = useState<Record<string, boolean>>({});
  const [assetActionBusy, setAssetActionBusy] = useState<string | null>(null);
  const [agendaActionBusy, setAgendaActionBusy] = useState<string | null>(null);
  const [assetDownloadingId, setAssetDownloadingId] = useState<string | null>(null);
  const [assetOpeningId, setAssetOpeningId] = useState<string | null>(null);
  const [receiptStatusByAgenda, setReceiptStatusByAgenda] = useState<Record<string, AgendaReceiptFlags>>({});
  const [receiptActionBusyKey, setReceiptActionBusyKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRows, setTotalRows] = useState(0);
  const [bootReady, setBootReady] = useState(false);
  const [appliedQ, setAppliedQ] = useState("");
  const forcePublicHandledRef = useRef(false);
  const [missaoData, setMissaoData] = useState<MissaoData | null>(null);
  const [loadingMissaoData, setLoadingMissaoData] = useState(false);
  const [agendaAdminSignals, setAgendaAdminSignals] = useState<AgendaAdminSignals>(() => getEmptyAdminSignals());
  const [managementDrawerOpen, setManagementDrawerOpen] = useState(false);
  const [welcomeConfig, setWelcomeConfig] = useState<ResolvedAgendaWelcome | null>(null);

  async function refreshWelcomeConfig() {
    try {
      setWelcomeConfig(await loadAgendaWelcome());
    } catch (welcomeError) {
      console.warn("[AGENDA_WELCOME] configuração interna indisponível:", welcomeError);
      setWelcomeConfig(null);
    }
  }

  const agendaAccessMode = useMemo(
    () => getAgendaAccessMode(roles, isPublicMode),
    [roles, isPublicMode]
  );
  const agendaUserCopy = useMemo(
    () => getAgendaUserExperienceCopy(agendaAccessMode),
    [agendaAccessMode]
  );

  useEffect(() => {
    if (!loadingRoles && sessionUserId) void refreshWelcomeConfig();
  }, [loadingRoles, sessionUserId]);

  const canPostAgenda = useMemo(() => {
    return canGovernAgendaByMode(agendaAccessMode, roles);
  }, [agendaAccessMode, roles]);

  const canDeleteOrArchiveAsset = useMemo(() => {
    return agendaAccessMode === "SUPERIOR";
  }, [agendaAccessMode]);

  const canViewHistorical = useMemo(() => {
    return agendaAccessMode === "SUPERIOR";
  }, [agendaAccessMode]);

  const canAccessTerritorios = useMemo(() => {
    return canAccessTerritoriosByMode(agendaAccessMode, roles);
  }, [agendaAccessMode, roles]);

  const isOperationalTerritorialProfile = useMemo(() => {
    return agendaAccessMode === "INDICATED_OPERATIONAL";
  }, [agendaAccessMode]);

  const isAgendaGestao = useMemo(() => {
    return agendaAccessMode === "SUPERIOR" || canGovernAgendaByMode(agendaAccessMode, roles);
  }, [agendaAccessMode, roles]);

  const filtered = useMemo(() => {
    const now = new Date();

    return items.filter((it) => {
      const derived = getDerivedStatus(it, now);
      if (derivedFilter !== "ALL" && derived !== derivedFilter) return false;
      return true;
    });
  }, [items, derivedFilter]);

  const operationalItems = useMemo(() => {
    const now = new Date();
    return filtered.filter((it) => {
      const derived = getDerivedStatus(it, now);
      if (derived === "OVERDUE" || derived === "ARCHIVED") return false;
      return !isHistoricalAgenda(it, now);
    });
  }, [filtered]);

  const activeAgendaItems = useMemo(() => {
    const now = new Date();
    return operationalItems.filter((it) => {
      const derived = getDerivedStatus(it, now);
      return derived === "TODAY" || derived === "IN_PROGRESS" || derived === "UPCOMING";
    });
  }, [operationalItems]);

  const historicalItems = useMemo(() => {
    const now = new Date();
    return filtered.filter((it) => {
      const derived = getDerivedStatus(it, now);
      return derived === "OVERDUE" || derived === "ARCHIVED" || isHistoricalAgenda(it, now);
    });
  }, [filtered]);

  const todayItems = useMemo(() => {
    const now = new Date();
    return operationalItems
      .filter((it) => getDerivedStatus(it, now) === "TODAY")
      .sort((a, b) => (getRowStartDate(a)?.getTime() ?? 0) - (getRowStartDate(b)?.getTime() ?? 0));
  }, [operationalItems]);

  const inProgressItems = useMemo(() => {
    const now = new Date();
    return operationalItems
      .filter((it) => getDerivedStatus(it, now) === "IN_PROGRESS")
      .sort((a, b) => (getRowStartDate(a)?.getTime() ?? 0) - (getRowStartDate(b)?.getTime() ?? 0));
  }, [operationalItems]);

  const upcomingItems = useMemo(() => {
    const now = new Date();
    return operationalItems
      .filter((it) => getDerivedStatus(it, now) === "UPCOMING")
      .sort((a, b) => (getRowStartDate(a)?.getTime() ?? 0) - (getRowStartDate(b)?.getTime() ?? 0));
  }, [operationalItems]);


  const managementSummary = useMemo(() => {
    const restrictedCount = operationalItems.filter((it) => it.access_level === "RESTRICTED").length;
    const publicCount = operationalItems.filter((it) => it.access_level === "PUBLIC").length;
    const unscheduledCount = operationalItems.filter((it) => getDerivedStatus(it, new Date()) === "UNSCHEDULED").length;
    return {
      restrictedCount,
      publicCount,
      unscheduledCount,
      archivedCount: historicalItems.length,
    };
  }, [operationalItems, historicalItems]);

  const agendaOperationalIntelligence = useMemo(() => {
    const now = new Date();
    const withAssets = operationalItems.filter((it) => getAssetCount(it) > 0);
    const withoutAssets = operationalItems.filter((it) => getAssetCount(it) === 0);
    const overdueActive = historicalItems.filter((it) => getDerivedStatus(it, now) === "OVERDUE" || isHistoricalAgenda(it, now));
    const unscheduled = operationalItems.filter((it) => getDerivedStatus(it, now) === "UNSCHEDULED");
    const restrictedWithoutScience = operationalItems.filter((it) => {
      if (it.access_level !== "RESTRICTED") return false;
      const receipt = agendaAdminSignals.receiptsByAgenda[it.id];
      return Number(receipt?.sciences ?? 0) === 0;
    });
    const publicWithoutRead = operationalItems.filter((it) => {
      if (it.access_level !== "PUBLIC") return false;
      const receipt = agendaAdminSignals.receiptsByAgenda[it.id];
      return Number(receipt?.reads ?? 0) === 0;
    });
    const withAssetWithoutDownload = operationalItems.filter((it) => {
      if (getAssetCount(it) === 0) return false;
      const logs = agendaAdminSignals.logsByAgenda[it.id];
      return Number(logs?.downloads ?? 0) === 0;
    });

    const rankedByConsumption = operationalItems
      .map((it) => {
        const logs = agendaAdminSignals.logsByAgenda[it.id];
        const receipt = agendaAdminSignals.receiptsByAgenda[it.id];
        const views = Number(logs?.views ?? 0);
        const opens = Number(logs?.opens ?? 0);
        const downloads = Number(logs?.downloads ?? 0);
        const reads = Number(receipt?.reads ?? 0);
        const sciences = Number(receipt?.sciences ?? 0);
        const total = views + opens + downloads + reads + sciences;
        return { row: it, total, views, opens, downloads, reads, sciences };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    return {
      totalOperational: operationalItems.length,
      today: todayItems.length,
      inProgress: inProgressItems.length,
      upcoming: upcomingItems.length,
      overdue: overdueActive.length,
      unscheduled: unscheduled.length,
      publicCount: managementSummary.publicCount,
      restrictedCount: managementSummary.restrictedCount,
      archived: managementSummary.archivedCount,
      withAssets: withAssets.length,
      withoutAssets: withoutAssets.length,
      totalAgendaViews: agendaAdminSignals.totalAgendaViews,
      totalAssetOpens: agendaAdminSignals.totalAssetOpens,
      totalAssetDownloads: agendaAdminSignals.totalAssetDownloads,
      totalReadConfirmations: agendaAdminSignals.totalReadConfirmations,
      totalScienceConfirmations: agendaAdminSignals.totalScienceConfirmations,
      lastConsumptionAt: agendaAdminSignals.lastConsumptionAt,
      overdueActive,
      unscheduledRows: unscheduled,
      withoutAssetRows: withoutAssets,
      restrictedWithoutScience,
      publicWithoutRead,
      withAssetWithoutDownload,
      rankedByConsumption,
    };
  }, [
    agendaAdminSignals,
    historicalItems.length,
    inProgressItems.length,
    managementSummary.archivedCount,
    managementSummary.publicCount,
    managementSummary.restrictedCount,
    operationalItems,
    todayItems.length,
    upcomingItems.length,
  ]);

  const agendaDecisionFunnel = useMemo(() => {
    const nextWithoutAsset = upcomingItems.filter((row) => getAssetCount(row) === 0).length;
    const inProgressWithoutScience = inProgressItems.filter((row) => {
      const receipt = agendaAdminSignals.receiptsByAgenda[row.id];
      return Number(receipt?.sciences ?? 0) === 0;
    }).length;

    return [
      {
        label: "Vencidas no histórico",
        value: agendaOperationalIntelligence.overdueActive.length,
        helper: "fora da operação; decisão consciente dos superiores",
      },
      {
        label: "Sem data",
        value: agendaOperationalIntelligence.unscheduledRows.length,
        helper: "exigem correção de planejamento antes de ir a campo",
      },
      {
        label: "Em andamento sem ciência",
        value: inProgressWithoutScience,
        helper: "ação ativa sem confirmação formal suficiente",
      },
      {
        label: "Próximas sem anexo",
        value: nextWithoutAsset,
        helper: "ação futura sem material vinculado",
      },
      {
        label: "Públicas sem leitura",
        value: agendaOperationalIntelligence.publicWithoutRead.length,
        helper: "comunicação pública ainda sem consumo registrado",
      },
    ];
  }, [agendaAdminSignals.receiptsByAgenda, agendaOperationalIntelligence, inProgressItems, upcomingItems]);


  const agendaExecutiveDecisionItems = useMemo(() => {
    const candidates: Array<{
      key: string;
      priority: number;
      badge: string;
      title: string;
      helper: string;
      row: AgendaRow;
    }> = [];

    const pushCandidate = (
      row: AgendaRow,
      priority: number,
      badge: string,
      title: string,
      helper: string
    ) => {
      if (!row?.id) return;
      if (candidates.some((item) => item.row.id === row.id)) return;
      candidates.push({
        key: `${priority}:${row.id}:${badge}`,
        priority,
        badge,
        title,
        helper,
        row,
      });
    };

    // Peso executivo GPV4:
    // Sem ciência = 100
    // Sem anexo = 90
    // Próxima crítica = 80
    // Vencida = 70
    // Pública sem leitura = 60
    for (const row of inProgressItems) {
      const receipt = agendaAdminSignals.receiptsByAgenda[row.id];
      if (Number(receipt?.sciences ?? 0) === 0) {
        pushCandidate(
          row,
          100,
          "SEM CIÊNCIA",
          "Cobrar confirmação formal",
          "Item em andamento sem ciência registrada pela estrutura."
        );
      }
    }

    for (const row of agendaOperationalIntelligence.withoutAssetRows) {
      pushCandidate(
        row,
        90,
        "SEM ANEXO",
        "Avaliar material de apoio",
        "Item ativo sem material vinculado."
      );
    }

    for (const row of upcomingItems) {
      if (getAssetCount(row) === 0) {
        pushCandidate(
          row,
          80,
          "PRÓXIMA CRÍTICA",
          "Preparar material antes da execução",
          "Agenda futura sem material vinculado."
        );
      }
    }

    for (const row of agendaOperationalIntelligence.overdueActive) {
      pushCandidate(
        row,
        70,
        "VENCIDA",
        "Remover da operação ativa",
        "Item vencido deve permanecer apenas no histórico para decisão superior."
      );
    }

    for (const row of agendaOperationalIntelligence.publicWithoutRead) {
      pushCandidate(
        row,
        60,
        "PÚBLICA SEM LEITURA",
        "Reforçar comunicação pública",
        "Conteúdo público ainda sem leitura registrada."
      );
    }

    for (const row of agendaOperationalIntelligence.restrictedWithoutScience) {
      pushCandidate(
        row,
        50,
        "RESTRITA SEM CIÊNCIA",
        "Acompanhar estrutura interna",
        "Conteúdo restrito publicado sem ciência suficiente."
      );
    }

    for (const row of agendaOperationalIntelligence.withAssetWithoutDownload) {
      pushCandidate(
        row,
        40,
        "ANEXO SEM CONSUMO",
        "Reforçar orientação",
        "Há material anexado, mas ainda sem download registrado."
      );
    }

    for (const row of agendaOperationalIntelligence.unscheduledRows) {
      pushCandidate(
        row,
        30,
        "SEM DATA",
        "Corrigir planejamento",
        "Item operacional sem data gera ambiguidade de campo e precisa ser regularizado."
      );
    }

    return candidates
      .sort((a, b) => {
        if (a.priority !== b.priority) return b.priority - a.priority;
        const aDate = getRowStartDate(a.row)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bDate = getRowStartDate(b.row)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        if (aDate !== bDate) return aDate - bDate;
        return String(a.row.titulo ?? "").localeCompare(String(b.row.titulo ?? ""));
      })
      .slice(0, 5);
  }, [agendaAdminSignals.receiptsByAgenda, agendaOperationalIntelligence, inProgressItems, upcomingItems]);

  const activeAgendaTableItems = useMemo(() => activeAgendaItems.slice(0, AGENDA_PAGE_SIZE), [activeAgendaItems]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(totalRows / AGENDA_PAGE_SIZE)), [totalRows]);

  const selectedIds = useMemo(() => Object.keys(selection).filter((id) => selection[id]), [selection]);

  const selectedRows = useMemo(() => {
    const map = new Map(items.map((item) => [item.id, item]));
    return selectedIds.map((id) => map.get(id)).filter((row): row is AgendaRow => !!row);
  }, [items, selectedIds]);

  const selectedOperationalIds = useMemo(
    () => selectedRows.filter((row) => !isHistoricalAgenda(row, new Date())).map((row) => row.id),
    [selectedRows]
  );

  const selectedHistoricalIds = useMemo(
    () => selectedRows.filter((row) => isHistoricalAgenda(row, new Date())).map((row) => row.id),
    [selectedRows]
  );

  function getReceiptStatus(agendaId: string) {
    return receiptStatusByAgenda[agendaId] ?? getEmptyReceiptFlags();
  }

  function hasReceiptConfirmed(agendaId: string, action: ReceiptAction) {
    const state = getReceiptStatus(agendaId);
    return action === "READ_CONFIRM" ? !!state.readConfirmedAt : !!state.acknowledgedConfirmedAt;
  }

  function getReceiptButtonLabel(agendaId: string, action: ReceiptAction) {
    const state = getReceiptStatus(agendaId);
    const timestamp = action === "READ_CONFIRM" ? state.readConfirmedAt : state.acknowledgedConfirmedAt;

    if (!timestamp) {
      return action === "READ_CONFIRM" ? "Confirmar leitura" : "Confirmar ciência";
    }

    return action === "READ_CONFIRM" ? "Leitura confirmada" : "Ciência confirmada";
  }

  function getReceiptHelperText(agendaId: string) {
    const state = getReceiptStatus(agendaId);
    const parts: string[] = [];

    if (state.readConfirmedAt) {
      parts.push(`Leitura: ${fmtDateTimeCompactBR(state.readConfirmedAt)}`);
    }

    if (state.acknowledgedConfirmedAt) {
      parts.push(`Ciência: ${fmtDateTimeCompactBR(state.acknowledgedConfirmedAt)}`);
    }

    return parts.join(" • ");
  }

  function getAssetCount(row: AgendaRow) {
    const loadedAssets = assetsByAgenda[row.id];

    if (Array.isArray(loadedAssets)) {
      return loadedAssets.length;
    }

    const viewCount = Number(row.asset_count ?? 0);
    return Number.isFinite(viewCount) && viewCount > 0 ? viewCount : 0;
  }

  function isSelected(id: string) {
    return !!selection[id];
  }

  function toggleSelect(id: string) {
    setSelection((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function selectVisibleRows(rows: AgendaRow[]) {
    if (!rows.length) return;
    setSelection((prev) => {
      const next = { ...prev };
      rows.forEach((row) => {
        next[row.id] = true;
      });
      return next;
    });
  }

  function clearVisibleRows(rows: AgendaRow[]) {
    if (!rows.length) return;
    setSelection((prev) => {
      const next = { ...prev };
      rows.forEach((row) => {
        delete next[row.id];
      });
      return next;
    });
  }

  function clearAllSelection() {
    setSelection({});
  }

  function resetFilters() {
    setQ("");
    setAppliedQ("");
    setAccessFilter("ALL");
    setDerivedFilter("ALL");
    setPeriodFilter("ALL");
  }

  function applySearch() {
    setAppliedQ(q.trim());
    setCurrentPage(1);
  }

  function resetForm() {
    setTitulo("");
    setDescricao("");
    setDataInicio("");
    setHoraInicio("");
    setDataFim("");
    setHoraFim("");
    setAccessLevel("PUBLIC");
    setCommandType("AGENDA");
    setQuantidadeAlvo("");
    setUnidadeAlvo("");
    setNewFiles([]);
    setUploadMsg(null);
  }

  async function loadTempoCasaDias(authUserId: string) {
    try {
      const { data: roleData, error: roleError } = await supabase
        .schema("gp")
        .from("role_assignments")
        .select("created_at")
        .eq("user_id", authUserId)
        .eq("status", "ACTIVE")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!roleError && roleData?.created_at) {
        return diffDaysFromNow(String(roleData.created_at));
      }
    } catch (err) {
      console.warn("[Agenda][PERTENCIMENTO] tempo de casa por role indisponível:", err);
    }

    try {
      const { data: profileData, error: profileError } = await supabase
        .schema("gp")
        .from("users_profile")
        .select("created_at")
        .eq("auth_user_id", authUserId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!profileError && profileData?.created_at) {
        return diffDaysFromNow(String(profileData.created_at));
      }
    } catch (err) {
      console.warn("[Agenda][PERTENCIMENTO] tempo de casa por profile indisponível:", err);
    }

    return null;
  }

  async function loadMissaoData() {
    setLoadingMissaoData(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const authUserId = sessionData.session?.user?.id ?? sessionUserId;
      const localEmail = localStorage.getItem("cadastro_email")?.trim().toLowerCase() ?? null;
      const tempoCasaDias = authUserId ? await loadTempoCasaDias(authUserId) : null;

      if (authUserId) {
        const { data, error } = await supabase
          .schema("gp")
          .from("v_governanca_global_usuarios_v2")
          .select(`
            auth_user_id,
            pontuacao_total,
            nivel_atual,
            status_progressao,
            apto_para_indicacao,
            total_interacoes_agenda,
            total_leituras,
            total_ciencia,
            total_download,
            total_visualizacao,
            total_score_operacional,
            semaforo,
            total_cadastros_30d,
            total_producao_30d,
            dias_sem_produzir,
            comparativo_pos_indicacao
          `)
          .eq("auth_user_id", authUserId)
          .limit(1)
          .maybeSingle();

        if (error) {
          console.warn("[MISSOES] governança global não disponível para o usuário autenticado:", error);
        } else if (data) {
          setMissaoData({
            pontuacao: Number(data.pontuacao_total ?? 0),
            nivel: Number(data.nivel_atual ?? 0),
            status: String(data.status_progressao ?? "INICIANTE"),
            apto: Boolean(data.apto_para_indicacao ?? false),
            semaforo: data.semaforo ? String(data.semaforo) : null,
            totalInteracoesAgenda: Number(data.total_interacoes_agenda ?? 0),
            totalLeituras: Number(data.total_leituras ?? 0),
            totalCiencia: Number(data.total_ciencia ?? 0),
            totalDownload: Number(data.total_download ?? 0),
            totalVisualizacao: Number(data.total_visualizacao ?? 0),
            totalScoreOperacional: Number(data.total_score_operacional ?? 0),
            totalCadastros30d: Number(data.total_cadastros_30d ?? 0),
            totalProducao30d: Number(data.total_producao_30d ?? 0),
            diasSemProduzir: data.dias_sem_produzir == null ? null : Number(data.dias_sem_produzir),
            comparativoPosIndicacao: data.comparativo_pos_indicacao ? String(data.comparativo_pos_indicacao) : null,
            tempoCasaDias,
          });
          return;
        }
      }

      if (!localEmail) {
        setMissaoData(null);
        return;
      }

      const { data, error } = await supabase
        .from("gp_colaboradores_apoiadores")
        .select("pontuacao_total,nivel_atual,status_progressao,apto_para_indicacao")
        .eq("email", localEmail)
        .maybeSingle();

      if (error) {
        console.warn("[MISSOES] evolução pública não disponível:", error);
        setMissaoData(null);
        return;
      }

      if (!data) {
        setMissaoData(null);
        return;
      }

      setMissaoData({
        pontuacao: Number(data.pontuacao_total ?? 0),
        nivel: Number(data.nivel_atual ?? 0),
        status: String(data.status_progressao ?? "INICIANTE"),
        apto: Boolean(data.apto_para_indicacao ?? false),
        semaforo: null,
        totalInteracoesAgenda: 0,
        totalLeituras: 0,
        totalCiencia: 0,
        totalDownload: 0,
        totalVisualizacao: 0,
        totalScoreOperacional: 0,
        totalCadastros30d: 0,
        totalProducao30d: 0,
        diasSemProduzir: null,
        comparativoPosIndicacao: null,
        tempoCasaDias: null,
      });
    } catch (err) {
      console.warn("[MISSOES] falha inesperada ao carregar desempenho:", err);
      setMissaoData(null);
    } finally {
      setLoadingMissaoData(false);
    }
  }

  async function logAgendaConsumptionEvent(
    agendaId: string,
    eventType: "AGENDA_VIEW" | "ASSET_OPEN" | "ASSET_DOWNLOAD",
    assetId: string | null = null
  ) {
    // Modo público não tem sessão Supabase e não pode consultar auth/role_assignments.
    // Missões públicas são registradas pelo fluxo próprio de gp_colaboradores_apoiadores.
    if (isPublicMode || !sessionUserId) return;

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !sessionData.session?.user?.id) {
        console.warn(`[Agenda][${eventType}] sessão inexistente - log gerencial ignorado`, sessionError);
        return;
      }

      const { error: logError } = await supabase
        .schema("gp")
        .from("gp_agenda_consumption_logs")
        .insert({
          agenda_id: agendaId,
          asset_id: assetId,
          user_id: sessionData.session.user.id,
          event_type: eventType,
        });

      if (logError) {
        console.warn(`[Agenda][${eventType}] log gerencial não gravado`, logError);
        return;
      }

      console.log(`[Agenda][${eventType}] log gerencial gravado`, {
        agenda_id: agendaId,
        asset_id: assetId,
        user_id: sessionData.session.user.id,
      });

    } catch (err) {
      console.warn(`[Agenda][${eventType}] log gerencial ignorado por falha inesperada`, err);
    }
  }

  async function loadAgendaAdminSignals(agendaIds: string[], mode: AgendaAccessMode) {
    if (mode !== "SUPERIOR" || !agendaIds.length) {
      setAgendaAdminSignals(getEmptyAdminSignals());
      return;
    }

    const uniqueAgendaIds = Array.from(new Set(agendaIds.filter(Boolean)));
    if (!uniqueAgendaIds.length) {
      setAgendaAdminSignals(getEmptyAdminSignals());
      return;
    }

    const nextSignals = getEmptyAdminSignals();

    try {
      const { data: logsData, error: logsError } = await supabase
        .schema("gp")
        .from("gp_agenda_consumption_logs")
        .select("agenda_id,event_type,created_at")
        .in("agenda_id", uniqueAgendaIds);

      if (logsError) {
        console.warn("[Agenda][INTELIGENCIA] logs de consumo indisponíveis para leitura administrativa:", logsError);
      } else {
        for (const row of ((logsData as Record<string, any>[]) ?? [])) {
          const agendaId = String(row.agenda_id ?? "").trim();
          if (!agendaId) continue;

          const eventType = normalizeAgendaLogEvent(row.event_type);
          const current = nextSignals.logsByAgenda[agendaId] ?? { views: 0, opens: 0, downloads: 0, lastAt: null };

          if (eventType === "AGENDA_VIEW") {
            current.views += 1;
            nextSignals.totalAgendaViews += 1;
          }

          if (eventType === "ASSET_OPEN") {
            current.opens += 1;
            nextSignals.totalAssetOpens += 1;
          }

          if (eventType === "ASSET_DOWNLOAD") {
            current.downloads += 1;
            nextSignals.totalAssetDownloads += 1;
          }

          const createdAt = typeof row.created_at === "string" ? row.created_at : null;
          current.lastAt = maxIsoDate(current.lastAt, createdAt);
          nextSignals.lastConsumptionAt = maxIsoDate(nextSignals.lastConsumptionAt, createdAt);
          nextSignals.logsByAgenda[agendaId] = current;
        }
      }

      const { data: receiptsData, error: receiptsError } = await supabase
        .schema("gp")
        .from("gp_agenda_read_receipts")
        .select("agenda_id,receipt_type,confirmed_at,created_at,updated_at")
        .in("agenda_id", uniqueAgendaIds);

      if (receiptsError) {
        console.warn("[Agenda][INTELIGENCIA] confirmações de leitura/ciência indisponíveis para leitura administrativa:", receiptsError);
      } else {
        for (const row of ((receiptsData as Record<string, any>[]) ?? [])) {
          const agendaId = String(row.agenda_id ?? "").trim();
          if (!agendaId) continue;

          const kind = normalizeReceiptAction(row.receipt_type);
          const current = nextSignals.receiptsByAgenda[agendaId] ?? { reads: 0, sciences: 0, lastAt: null };

          if (kind === "READ_CONFIRM") {
            current.reads += 1;
            nextSignals.totalReadConfirmations += 1;
          }

          if (kind === "SCIENCE_CONFIRM") {
            current.sciences += 1;
            nextSignals.totalScienceConfirmations += 1;
          }

          const timestamp = pickReceiptTimestamp(row);
          current.lastAt = maxIsoDate(current.lastAt, timestamp);
          nextSignals.lastConsumptionAt = maxIsoDate(nextSignals.lastConsumptionAt, timestamp);
          nextSignals.receiptsByAgenda[agendaId] = current;
        }
      }
    } catch (err) {
      console.warn("[Agenda][INTELIGENCIA] falha inesperada ao consolidar sinais administrativos:", err);
    }

    setAgendaAdminSignals(nextSignals);
  }

  async function loadReadReceipts(agendaIds: string[], currentUserId: string | null) {
    if (!currentUserId || !agendaIds.length) {
      setReceiptStatusByAgenda({});
      return;
    }

    const uniqueAgendaIds = Array.from(new Set(agendaIds.filter(Boolean)));
    if (!uniqueAgendaIds.length) {
      setReceiptStatusByAgenda({});
      return;
    }

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_agenda_read_receipts")
      .select("*")
      .eq("user_id", currentUserId)
      .in("agenda_id", uniqueAgendaIds);

    if (error) {
      console.error("[Agenda][READ_RECEIPTS] erro ao carregar comprovantes", error);
      return;
    }

    setReceiptStatusByAgenda(reduceReceiptRows((data as Record<string, any>[]) ?? []));
  }

  async function loadRolesAndAgenda(isMounted: () => boolean) {
    setLoading(true);
    setError(null);

    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (!isMounted()) return;

    if (sessionErr) {
      setIsPublicMode(true);
      setSessionUserId(null);
      setRoles([]);
      setItems([]);
      setTotalRows(0);
      setLoadingRoles(false);
      setLoading(false);
      setError(`Erro sessão: ${sessionErr.message}`);
      return;
    }

    const session = sessionData.session;
    let localIsPublicMode = false;
    let activeRoles: string[] = [];

    if (!session) {
      localIsPublicMode = false;
      setIsPublicMode(false);
      setSessionUserId(null);
      setRoles([]);
      setItems([]);
      setTotalRows(0);
      setLoadingRoles(false);
      setLoading(false);
      setError("Sessão administrativa inválida. Faça login novamente.");
      return;
    } else {
      setIsPublicMode(false);
      setSessionUserId(session.user.id);
      setLoadingRoles(true);

      const { data: rolesData, error: rolesErr } = await supabase
        .schema("gp")
        .from("role_assignments")
        .select("role,status")
        .eq("user_id", session.user.id)
        .eq("status", "ACTIVE");

      if (!isMounted()) return;

      if (rolesErr) {
        setRoles([]);
        setLoadingRoles(false);
        setItems([]);
        setTotalRows(0);
        setLoading(false);
        setError(`Erro roles: ${rolesErr.message}`);
        return;
      }

      activeRoles = ((rolesData as RoleRow[]) ?? [])
        .filter((r) => r.status === "ACTIVE")
        .map((r) => normalizeRole(r.role));

      setRoles(activeRoles);
      setLoadingRoles(false);
    }

    const localAgendaAccessMode = getAgendaAccessMode(activeRoles, localIsPublicMode);
    const localCanReadRestricted = canReadRestrictedAgenda(localAgendaAccessMode);

    const effectiveAccessFilter: "ALL" | AccessLevel = localIsPublicMode || !localCanReadRestricted
      ? "PUBLIC"
      : accessFilter;

    const baseFilterOptions = {
      accessFilter: effectiveAccessFilter,
      periodFilter,
      searchTerm: appliedQ,
    };

    let countBase = supabase
      .schema("gp")
      .from("v_agenda_operacional")
      .select("id", { count: "exact", head: true });

    if (normalizedFocusAgendaId) {
      countBase = countBase.eq("id", normalizedFocusAgendaId);
    }

    const countQuery = applyAgendaBaseFilters(countBase, baseFilterOptions);
    const { count, error: countErr } = await countQuery;

    if (!isMounted()) return;

    if (countErr) {
      setItems([]);
      setTotalRows(0);
      setLoading(false);
      setError(`Erro agenda (count): ${countErr.message}`);
      return;
    }

    const safeCount = count ?? 0;
    setTotalRows(safeCount);

    const totalPagesForQuery = Math.max(1, Math.ceil(safeCount / AGENDA_PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPagesForQuery);

    if (safePage !== currentPage) {
      setCurrentPage(safePage);
      setLoading(false);
      return;
    }

    const rangeFrom = (safePage - 1) * AGENDA_PAGE_SIZE;
    const rangeTo = rangeFrom + AGENDA_PAGE_SIZE - 1;

    let dataBase = supabase
      .schema("gp")
      .from("v_agenda_operacional")
      .select(`
        id,
        titulo,
        descricao,
        tipo,
        pasta,
        quantidade_alvo,
        unidade_alvo,
        data_inicio,
        data_fim,
        status,
        status_operacional,
        access_level,
        retention_mode,
        archived_at,
        archived_by,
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
        is_unscheduled,
        asset_count
      `);

    if (normalizedFocusAgendaId) {
      dataBase = dataBase.eq("id", normalizedFocusAgendaId);
    }

    let dataQuery = applyAgendaBaseFilters(dataBase, baseFilterOptions)
      .order("data_inicio", { ascending: true })
      .order("created_at", { ascending: false })
      .range(rangeFrom, rangeTo);

    const { data, error } = await dataQuery;

    if (!isMounted()) return;

    if (error) {
      setError(`Erro agenda (view operacional): ${error.message}`);
      setItems([]);
      setReceiptStatusByAgenda({});
    } else {
      const nextItems = (data as AgendaRow[]) ?? [];
      setItems(nextItems);

      if (normalizedFocusAgendaId && nextItems.some((row) => row.id === normalizedFocusAgendaId)) {
        setOpenAgendaId(normalizedFocusAgendaId);
        setShowHistorical(nextItems.some((row) => row.id === normalizedFocusAgendaId && isHistoricalAgenda(row, new Date())));
        await ensureAssetsLoaded(normalizedFocusAgendaId);
      }

      const visibleAgendaIds = nextItems.map((row) => row.id);

      await loadReadReceipts(
        visibleAgendaIds,
        localIsPublicMode ? null : session?.user?.id ?? null
      );

      await loadAgendaAdminSignals(visibleAgendaIds, localAgendaAccessMode);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (forcePublicHandledRef.current) return;
    forcePublicHandledRef.current = true;

    (async () => {
      const forcePublic = localStorage.getItem("gp_force_public") === "1";
      if (forcePublic) {
        try {
          await supabase.auth.signOut();
        } finally {
          localStorage.removeItem("gp_force_public");
        }
      }
      setBootReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!bootReady) return;

    if (agendaAccessMode === "SUPERIOR") {
      setMissaoData(null);
      setLoadingMissaoData(false);
      return;
    }

    loadMissaoData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootReady, sessionUserId, agendaAccessMode]);

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedQ, accessFilter, periodFilter, derivedFilter]);

  useEffect(() => {
    setSelection((prev) => {
      const allowedIds = new Set(items.map((item) => item.id));
      const next: Record<string, boolean> = {};
      for (const [id, checked] of Object.entries(prev)) {
        if (checked && allowedIds.has(id)) next[id] = true;
      }
      return next;
    });
  }, [items]);

  useEffect(() => {
    if (!bootReady) return;

    let mounted = true;
    const isMounted = () => mounted;

    loadRolesAndAgenda(isMounted);

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootReady, appliedQ, accessFilter, periodFilter, currentPage, normalizedFocusAgendaId]);

  async function refreshAgenda() {
    let mounted = true;
    const isMounted = () => mounted;
    await loadRolesAndAgenda(isMounted);
    mounted = false;
  }

  async function saveAgendaReadReceipt(agendaId: string, action: ReceiptAction) {
    if (!sessionUserId) {
      setReceiptMessageByAgenda((prev) => ({
        ...prev,
        [agendaId]: "Sessão inválida para confirmar leitura ou ciência.",
      }));
      return;
    }

    const busyKey = `${agendaId}:${action}`;
    setReceiptActionBusyKey(busyKey);
    setReceiptMessageByAgenda((prev) => ({ ...prev, [agendaId]: "" }));

    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .schema("gp")
      .from("gp_agenda_read_receipts")
      .upsert(
        {
          agenda_id: agendaId,
          user_id: sessionUserId,
          receipt_type: action,
          confirmed_at: nowIso,
          notes: null,
        },
        {
          onConflict: "agenda_id,user_id,receipt_type",
          ignoreDuplicates: false,
        }
      );

    if (error) {
      setReceiptActionBusyKey(null);
      setReceiptMessageByAgenda((prev) => ({
        ...prev,
        [agendaId]: error.message,
      }));
      return;
    }

    setReceiptStatusByAgenda((prev) => {
      const current = prev[agendaId] ?? getEmptyReceiptFlags();
      return {
        ...prev,
        [agendaId]: {
          ...current,
          readConfirmedAt: action === "READ_CONFIRM" ? nowIso : current.readConfirmedAt,
          acknowledgedConfirmedAt: action === "SCIENCE_CONFIRM" ? nowIso : current.acknowledgedConfirmedAt,
        },
      };
    });

    setUploadMsg(action === "READ_CONFIRM" ? "Leitura confirmada com sucesso." : "Ciência confirmada com sucesso.");
    setReceiptMessageByAgenda((prev) => ({
      ...prev,
      [agendaId]: action === "READ_CONFIRM" ? "Leitura confirmada com sucesso." : "Ciência confirmada com sucesso.",
    }));
    await loadMissaoData();
    setReceiptActionBusyKey(null);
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
      setError(`Erro ao carregar anexos: ${error.message}`);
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

  async function ensureAssetsLoaded(agendaId: string) {
    if (!assetsByAgenda[agendaId]) {
      await loadAssetsForAgenda(agendaId);
    }
  }

  async function toggleAssets(agendaId: string) {
    if (openAgendaId === agendaId) {
      setOpenAgendaId(null);
      return;
    }

    await logAgendaConsumptionEvent(agendaId, "AGENDA_VIEW");
    setOpenAgendaId(agendaId);
    await ensureAssetsLoaded(agendaId);
  }

  function onPickFiles(files: FileList | null) {
    if (!files) {
      setNewFiles([]);
      setUploadMsg(null);
      return;
    }

    const arr = Array.from(files);
    const { validFiles, errors } = validateFiles(arr);

    setNewFiles(validFiles);

    if (errors.length > 0) {
      setUploadMsg(errors.join(" "));
      return;
    }

    if (validFiles.length > 0) {
      setUploadMsg(
        `${validFiles.length} arquivo(s) validado(s) com sucesso. Limites: ${MAX_FILES_PER_UPLOAD} arquivos e ${MAX_FILE_SIZE_MB} MB por arquivo.`
      );
    } else {
      setUploadMsg(null);
    }
  }

  function openHiddenPicker(inputId: string) {
    const el = document.getElementById(inputId) as HTMLInputElement | null;
    el?.click();
  }

  async function ensureAuthenticatedSession() {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      throw new Error(`Falha ao validar sessão: ${sessionError.message}`);
    }

    if (sessionData.session?.user?.id) {
      return {
        userId: sessionData.session.user.id,
        accessToken: sessionData.session.access_token ?? null,
      };
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(`Falha ao obter usuário autenticado: ${userError.message}`);
    }

    if (!userData.user?.id) {
      throw new Error("Sessão expirada ou inválida. Faça login novamente.");
    }

    return {
      userId: userData.user.id,
      accessToken: null,
    };
  }

  async function uploadAndInsertAssets(agendaId: string, files: File[]) {
    const authContext = await ensureAuthenticatedSession();

    if (sessionUserId !== authContext.userId) {
      setSessionUserId(authContext.userId);
    }

    if (!files.length) return;

    const { validFiles, errors } = validateFiles(files);

    if (errors.length > 0) {
      throw new Error(errors.join(" "));
    }

    if (!validFiles.length) {
      throw new Error("Nenhum arquivo válido para upload.");
    }

    setUploading(true);
    setUploadMsg(null);

    for (const f of validFiles) {
      const cleanName = sanitizePathSegment(f.name);
      const ext = extFromName(cleanName) || extFromName(f.name);
      const safeName = ext ? cleanName.replace(/\.[^/.]+$/, `.${ext}`) : cleanName;
      const storagePath = `${agendaId}/${Date.now()}_${safeName}`;

      const { error: upErr } = await supabase.storage.from("gp-materials").upload(storagePath, f, {
        upsert: false,
        contentType: f.type || "application/octet-stream",
      });

      if (upErr) {
        setUploading(false);
        throw new Error(`Falha no upload (${f.name}): ${upErr.message}`);
      }

      const insertPayload = {
        agenda_id: agendaId,
        file_name: f.name,
        file_type: f.type || "application/octet-stream",
        storage_path: storagePath,
      };

      const { error: insErr } = await supabase.schema("gp").from("gp_agenda_assets").insert(insertPayload);

      if (insErr) {
        setUploading(false);
        throw new Error(`Falha ao registrar anexo (${f.name}): ${insErr.message}`);
      }
    }

    setUploading(false);
    setUploadMsg("Anexos enviados e vinculados à Agenda com sucesso.");
  }

  async function onCreate() {
    console.log("[Agenda][CREATE] clique no botão Publicar", { canPostAgenda, saving, uploading, titulo: titulo.trim(), accessLevel, arquivosSelecionados: newFiles.length });

    if (!canPostAgenda) {
      setError("Sem permissão para postar na Agenda.");
      return;
    }

    const t = titulo.trim();
    if (!t) {
      setError("Título é obrigatório.");
      return;
    }

    if (!accessLevel) {
      setError("Selecione o público da postagem: Agenda Pública ou Agenda Restrita.");
      return;
    }

    setSaving(true);
    setError(null);
    setUploadMsg(null);

    try {
      const authContext = await ensureAuthenticatedSession();

      if (sessionUserId !== authContext.userId) {
        setSessionUserId(authContext.userId);
      }

      console.log("[Agenda][CREATE] sessão validada", {
        userId: authContext.userId,
        hasAccessToken: !!authContext.accessToken,
      });

      const dataInicioIso = buildISOFromDateAndHour(dataInicio, horaInicio, false);
      const dataFimIso = buildISOFromDateAndHour(dataFim, horaFim, true);
      const commandClassification = AGENDA_COMMAND_CLASSIFICATION[commandType];
      const acceptsQuantitativeTarget = ["META", "MISSAO", "OBJETIVO"].includes(commandType);
      const parsedQuantidadeAlvo =
        quantidadeAlvo.trim() === "" ? null : Number(quantidadeAlvo.replace(",", "."));

      if (
        quantidadeAlvo.trim() !== "" &&
        (!Number.isFinite(parsedQuantidadeAlvo) || Number(parsedQuantidadeAlvo) <= 0)
      ) {
        throw new Error("A quantidade esperada deve ser maior que zero.");
      }

      if ((parsedQuantidadeAlvo === null) !== (unidadeAlvo.trim() === "")) {
        throw new Error("Informe juntos a quantidade esperada e a unidade de medida.");
      }

      if (commandType === "META" && parsedQuantidadeAlvo === null) {
        throw new Error("Toda Meta precisa de uma quantidade esperada.");
      }

      if (commandType === "META" && unidadeAlvo.trim() === "") {
        throw new Error("Toda Meta precisa de uma unidade de medida.");
      }

      if (commandType === "META" && !dataFimIso) {
        throw new Error("Toda Meta precisa de data e hora para conclusão.");
      }

      if (acceptsQuantitativeTarget && parsedQuantidadeAlvo !== null && !dataFimIso) {
        throw new Error("Uma Missão ou Objetivo quantitativo precisa de data e hora para conclusão.");
      }

      if (!dataInicioIso) {
        throw new Error("Data e hora de início são obrigatórias para publicar na Agenda.");
      }

      const payload = {
        titulo: t,
        descricao: descricao.trim() || null,
        data_inicio: dataInicioIso,
        data_fim: dataFimIso,
        access_level: accessLevel,
        tipo: commandClassification.tipo,
        pasta: commandClassification.pasta,
        quantidade_alvo: acceptsQuantitativeTarget ? parsedQuantidadeAlvo : null,
        unidade_alvo: acceptsQuantitativeTarget ? unidadeAlvo.trim() || null : null,
        created_by: authContext.userId,
      };

      console.log("[Agenda][CREATE] payload", payload);

      const {
        data: { session },
        error: sessionInsertError,
      } = await supabase.auth.getSession();

      console.log("SESSION INSERT:", { session });

      if (sessionInsertError) {
        throw new Error(`Erro ao validar sessão antes do INSERT: ${sessionInsertError.message}`);
      }

      if (!session) {
        throw new Error("Sessão ainda não carregada");
      }

      if (!session.access_token) {
        throw new Error("Sessão sem access_token no momento do INSERT. Faça login novamente.");
      }

      const { data: createdAgenda, error } = await supabase
        .schema("gp")
        .from("gp_agenda")
        .insert(payload)
        .select("id")
        .single();

      if (error) {
        throw error;
      }

      if (!createdAgenda?.id) {
        throw new Error("Agenda criada, mas o ID não foi retornado para vincular anexos.");
      }

      const hadNewFiles = newFiles.length > 0;

      if (hadNewFiles) {
        await uploadAndInsertAssets(createdAgenda.id, newFiles);
      }

      resetForm();

      // Reset visual após INSERT puro: evita item criado ficar escondido por filtro/paginação.
      setQ("");
      setAppliedQ("");
      setAccessFilter("ALL");
      setDerivedFilter("ALL");
      setPeriodFilter("ALL");
      setCurrentPage(1);

      setUploadMsg(
        hadNewFiles
          ? "Agenda criada com sucesso. Anexos enviados e vinculados à Agenda."
          : "Agenda criada com sucesso."
      );

      await refreshAgenda();
    } catch (e: any) {
      const message = e?.message ?? "erro desconhecido";
      console.error("[Agenda][CREATE] falha", e);
      setError(`Erro ao criar: ${message}`);
    } finally {
      setSaving(false);
    }
  }

  async function onAddAssetsToExistingAgenda(agendaId: string, files: File[]) {
    if (!canPostAgenda) {
      setError("Sem permissão para anexar na Agenda.");
      return;
    }

    const row = items.find((item) => item.id === agendaId);
    if (!row) {
      setError("Agenda não encontrada para aplicar a regra de governança.");
      return;
    }

    const now = new Date();
    if (!canAttachAssetsToAgenda(row, roles, isPublicMode, now)) {
      setError(getGovernanceModeHelp(row, roles, isPublicMode, now));
      return;
    }

    if (!files.length) {
      setUploadMsg("Selecione pelo menos 1 arquivo para anexar.");
      return;
    }

    try {
      await uploadAndInsertAssets(agendaId, files);
      await loadAssetsForAgenda(agendaId);
    } catch (e: any) {
      setError(`Falha ao anexar: ${e?.message ?? "erro desconhecido"}`);
    } finally {
      setUploading(false);
    }
  }

  async function getAssetBlob(asset: AgendaAssetRow) {
    const { data, error } = await supabase.storage.from("gp-materials").download(asset.storage_path);

    if (error) {
      throw new Error(error.message);
    }

    return data as Blob;
  }

  async function onDownloadAsset(asset: AgendaAssetRow) {
    if (!asset?.storage_path) {
      setError("Anexo sem storage_path (metadado inválido).");
      return;
    }

    setAssetDownloadingId(asset.id);
    setError(null);

    try {
      try {
        await registrarDownloadMaterial({
          agendaId: asset.agenda_id,
          agendaAssetId: asset.id,
          storagePath: asset.storage_path,
          titulo: asset.file_name,
        });
      } catch (missionErr) {
        console.warn("[MISSOES] download permitido; registro da missão não concluído:", missionErr);
      }

      await logAgendaConsumptionEvent(asset.agenda_id, "ASSET_DOWNLOAD", asset.id);
      const nextDownloadedAssetIds = Array.from(
        new Set([...(downloadedAssetIdsByAgenda[asset.agenda_id] ?? []), asset.id])
      );
      setDownloadedAssetIdsByAgenda((prev) => ({
        ...prev,
        [asset.agenda_id]: nextDownloadedAssetIds,
      }));
      const openedAssetIds = new Set(openedAssetIdsByAgenda[asset.agenda_id] ?? []);
      if (
        (assetsByAgenda[asset.agenda_id] ?? []).every(
          (item) => openedAssetIds.has(item.id) && nextDownloadedAssetIds.includes(item.id)
        )
      ) {
        setReceiptMessageByAgenda((prev) => ({ ...prev, [asset.agenda_id]: "" }));
      }
      await loadMissaoData();

      const blob = await getAssetBlob(asset);
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = safeDownloadName(asset.file_name);
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e: any) {
      setError(`Falha no download: ${e?.message ?? "erro desconhecido"}`);
    } finally {
      setAssetDownloadingId(null);
    }
  }

  async function onOpenAsset(asset: AgendaAssetRow) {
    if (!asset?.storage_path) {
      setError("Anexo sem storage_path (metadado inválido).");
      return;
    }

    setAssetOpeningId(asset.id);
    setError(null);

    try {
      await logAgendaConsumptionEvent(asset.agenda_id, "ASSET_OPEN", asset.id);
      const nextOpenedAssetIds = Array.from(
        new Set([...(openedAssetIdsByAgenda[asset.agenda_id] ?? []), asset.id])
      );
      setOpenedAssetIdsByAgenda((prev) => ({
        ...prev,
        [asset.agenda_id]: nextOpenedAssetIds,
      }));
      const downloadedAssetIds = new Set(downloadedAssetIdsByAgenda[asset.agenda_id] ?? []);
      if (
        (assetsByAgenda[asset.agenda_id] ?? []).every(
          (item) => nextOpenedAssetIds.includes(item.id) && downloadedAssetIds.has(item.id)
        )
      ) {
        setReceiptMessageByAgenda((prev) => ({ ...prev, [asset.agenda_id]: "" }));
      }

      const blob = await getAssetBlob(asset);
      openBlobInNewTab(blob, safeDownloadName(asset.file_name));
    } catch (e: any) {
      setError(`Falha ao abrir anexo: ${e?.message ?? "erro desconhecido"}`);
    } finally {
      setAssetOpeningId(null);
    }
  }

  async function onArchiveAsset(assetId: string, archive: boolean) {
    if (!canDeleteOrArchiveAsset) {
      setError("Sem permissão para arquivar/remover anexos.");
      return;
    }

    setAssetActionBusy(assetId);
    setError(null);

    try {
      const { error } = await supabase.schema("gp").rpc("rpc_archive_agenda_asset", {
        p_asset_id: assetId,
        p_archive: archive,
      });

      if (error) {
        setError(`Falha ao arquivar: ${error.message}`);
        return;
      }

      setUploadMsg("Anexo arquivado com sucesso.");
      if (openAgendaId) await loadAssetsForAgenda(openAgendaId);
    } finally {
      setAssetActionBusy(null);
    }
  }

  async function onArchiveAgenda(row: AgendaRow, options?: { silent?: boolean }) {
    if (!canDeleteOrArchiveAsset) {
      setError("Sem permissão para arquivar agenda.");
      return false;
    }

    if (!options?.silent) {
      const confirmed = window.confirm(`Confirma arquivar esta agenda?\n\n${row.titulo ?? "Sem título"}`);
      if (!confirmed) return false;
    }

    setAgendaActionBusy(row.id);
    setError(null);

    try {
      const { error } = await supabase.schema("gp").rpc("rpc_archive_agenda", {
        p_agenda_id: row.id,
      });

      if (error) {
        setError(`Erro ao arquivar agenda: ${error.message}`);
        return false;
      }

      setUploadMsg("Agenda arquivada com sucesso.");
      if (openAgendaId === row.id) {
        setOpenAgendaId(null);
      }
      await refreshAgenda();
      return true;
    } finally {
      setAgendaActionBusy(null);
    }
  }

  async function onDeleteAgenda(row: AgendaRow, options?: { silent?: boolean }) {
    if (!canArchiveAgenda(row, roles)) {
      setError("Sem permissão para remover esta agenda da operação.");
      return false;
    }

    if (!options?.silent) {
      const confirmation = window.prompt(
        `Digite EXCLUIR para confirmar a remoção da agenda da operação:\n\n${row.titulo ?? "Sem título"}`
      );
      if (confirmation !== "EXCLUIR") return false;
    }

    setAgendaActionBusy(row.id);
    setError(null);

    try {
      const { error } = await supabase.schema("gp").rpc("rpc_delete_agenda", { p_agenda_id: row.id });

      if (error) {
        setError(`Erro ao remover agenda da operação: ${error.message}`);
        return false;
      }

      setUploadMsg("Agenda deletada com sucesso.");
      if (openAgendaId === row.id) {
        setOpenAgendaId(null);
      }
      await refreshAgenda();
      return true;
    } finally {
      setAgendaActionBusy(null);
    }
  }

  async function onBatchArchiveSelected() {
    if (!canDeleteOrArchiveAsset || selectedRows.length === 0) return;

    const targetRows = selectedRows.filter((row) => !row.archived_at);
    if (!targetRows.length) {
      setUploadMsg("Nenhum item selecionado disponível para arquivamento.");
      return;
    }

    const confirmed = window.confirm(`Arquivar ${targetRows.length} agenda(s) selecionada(s)?`);
    if (!confirmed) return;

    setBatchBusy(true);
    setError(null);

    let success = 0;
    for (const row of targetRows) {
      const ok = await onArchiveAgenda(row, { silent: true });
      if (ok) success += 1;
    }

    setBatchBusy(false);
    clearAllSelection();
    setUploadMsg(`${success} agenda(s) arquivada(s) em lote.`);
  }

  async function onBatchRemoveSelected() {
    if (!canDeleteOrArchiveAsset || selectedRows.length === 0) return;

    const confirmation = window.prompt(
      `Digite DELETAR para excluir definitivamente ${selectedRows.length} agenda(s) selecionada(s).`
    );
    if (confirmation !== "DELETAR") return;

    setBatchBusy(true);
    setError(null);

    let success = 0;
    for (const row of selectedRows) {
      const ok = await onDeleteAgenda(row, { silent: true });
      if (ok) success += 1;
    }

    setBatchBusy(false);
    clearAllSelection();
    setUploadMsg(`${success} agenda(s) deletada(s) em lote.`);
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

  function renderAgendaActionButtons(row: AgendaRow) {
    const now = new Date();
    const governanceMode = getAgendaGovernanceMode(row, roles, isPublicMode, now);
    const governanceHelp = getGovernanceModeHelp(row, roles, isPublicMode, now);
    const canEditCurrentAgenda = canEditAgenda(row, roles, isPublicMode, now);
    const canAttachCurrentAgenda = canAttachAgenda(row, roles, isPublicMode, now);
    const governanceInlineMessage = canEditCurrentAgenda
      ? "Edição estrutural liberada para esta agenda."
      : canAttachCurrentAgenda
        ? "Estrutura travada pelo status; permitido somente anexar material complementar."
        : "Edição bloqueada pelo status atual da agenda.";
    const readBusy = receiptActionBusyKey === `${row.id}:READ_CONFIRM`;
    const acknowledgedBusy = receiptActionBusyKey === `${row.id}:SCIENCE_CONFIRM`;
    const readConfirmed = hasReceiptConfirmed(row.id, "READ_CONFIRM");
    const acknowledgedConfirmed = hasReceiptConfirmed(row.id, "SCIENCE_CONFIRM");
    const receiptHelper = getReceiptHelperText(row.id);
    const canConfirmReceipts = !isPublicMode && !!sessionUserId;

    return (
      <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
        {receiptMessageByAgenda[row.id] && (
          <div
            role="status"
            style={{
              maxWidth: 420,
              color: "#f0c45a",
              fontSize: 12,
              fontWeight: 800,
              lineHeight: 1.45,
              textAlign: "right",
            }}
          >
            {receiptMessageByAgenda[row.id]}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button className="gp-btn" onClick={() => toggleAssets(row.id)} title={governanceHelp}>
            {openAgendaId === row.id ? "Ocultar anexos" : `Ver anexos${getAssetCount(row) ? ` (${getAssetCount(row)})` : ""}`}
          </button>

          {canConfirmReceipts && (
            <>
              <button
                className="gp-btn"
                onClick={() => saveAgendaReadReceipt(row.id, "READ_CONFIRM")}
                disabled={readBusy || readConfirmed}
                style={{ opacity: readConfirmed ? 0.82 : 1 }}
              >
                {readBusy ? "Gravando..." : getReceiptButtonLabel(row.id, "READ_CONFIRM")}
              </button>

              <button
                className="gp-btn"
                onClick={() => saveAgendaReadReceipt(row.id, "SCIENCE_CONFIRM")}
                disabled={acknowledgedBusy || acknowledgedConfirmed || !readConfirmed}
                style={{ opacity: acknowledgedConfirmed ? 0.82 : readConfirmed ? 1 : 0.6 }}
                title={!readConfirmed ? "Confirme a leitura antes de confirmar ciência." : undefined}
              >
                {acknowledgedBusy ? "Gravando..." : getReceiptButtonLabel(row.id, "SCIENCE_CONFIRM")}
              </button>
            </>
          )}

          {!isPublicMode && canDeleteOrArchiveAsset && (!row.archived_at || isHistoricalAgenda(row, new Date())) && (
            <button
              className="gp-btn"
              onClick={() => onArchiveAgenda(row)}
              disabled={agendaActionBusy === row.id || batchBusy}
              title="Arquivar agenda: remove da operação mantendo registro e log."
              style={{ opacity: 0.95 }}
            >
              {agendaActionBusy === row.id ? "Processando..." : "Arquivar"}
            </button>
          )}

          {!isPublicMode && canArchiveAgenda(row, roles) && (
            <button
              className="gp-btn"
              onClick={() => onDeleteAgenda(row)}
              disabled={agendaActionBusy === row.id || batchBusy}
              title="Delete consciente: ação definitiva, restrita a superiores e registrada em log."
              style={{
                opacity: 0.95,
                borderColor: "rgba(255,107,107,0.28)",
                color: "#ffd3d3",
                background: "rgba(120,24,24,0.26)",
              }}
            >
              {agendaActionBusy === row.id ? "Processando..." : "Deletar"}
            </button>
          )}
        </div>

        {(canConfirmReceipts || (!isPublicMode && canGovernAgenda(roles, isPublicMode))) && (
          <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
              {!isPublicMode && canGovernAgenda(roles, isPublicMode) && (
                <span style={getGovernanceBadgeStyle(governanceMode)} title={governanceHelp}>
                  {fmtGovernanceModeLabel(governanceMode)}
                </span>
              )}

              {canConfirmReceipts && receiptHelper && (
                <span style={{ color: "rgba(242,242,242,0.62)", fontSize: 12, lineHeight: 1.4 }}>{receiptHelper}</span>
              )}
            </div>

            {!isPublicMode && canGovernAgenda(roles, isPublicMode) && (
              <div
                style={{
                  color: canEditCurrentAgenda ? "rgba(155,231,191,0.92)" : "rgba(242,242,242,0.58)",
                  fontSize: 12,
                  lineHeight: 1.45,
                  textAlign: "right",
                  maxWidth: 320,
                }}
              >
                {governanceInlineMessage}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div style={UI.container}>
        <div style={UI.sectionCard}>
          <h1 style={{ ...UI.title, fontSize: "2.2rem" }}>Agenda, Missões e Eventos</h1>
          <p style={{ ...UI.subtitle, marginTop: 12 }}>Carregando…</p>
        </div>
      </div>
    );
  }

  if (modoNovo) {
    return (
      <div style={UI.container}>
        <div style={UI.pageShell}>
          <section style={UI.sectionCard}>
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={UI.eyebrow}>Nova publicação</div>
                  <div style={{ fontSize: 28, fontWeight: 900, color: "#d3a028" }}>Criar postagem da Agenda</div>
                  <div style={{ color: "rgba(242,242,242,0.72)", fontSize: 14 }}>
                    Obrigatório: definir se a postagem é <b>PÚBLICA</b> ou <b>RESTRITA</b> antes de salvar.
                  </div>
                </div>

                <button type="button" className="gp-btn" onClick={() => navigate("/agenda")} disabled={saving || uploading}>
                  Voltar
                </button>
              </div>

              {!loadingRoles && !canPostAgenda && (
                <div style={{ color: "rgba(242,242,242,0.70)" }}>Você não tem permissão para postar ou anexar.</div>
              )}

              {canPostAgenda && (
                <div style={{ display: "grid", gap: 14 }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      className="gp-btn"
                      onClick={() => setAccessLevel("PUBLIC")}
                      disabled={saving || uploading}
                      style={{
                        opacity: accessLevel === "PUBLIC" ? 1 : 0.72,
                        borderWidth: accessLevel === "PUBLIC" ? 2 : 1,
                      }}
                    >
                      Agenda Pública
                    </button>

                    <button
                      className="gp-btn"
                      onClick={() => setAccessLevel("RESTRICTED")}
                      disabled={saving || uploading}
                      style={{
                        opacity: accessLevel === "RESTRICTED" ? 1 : 0.72,
                        borderWidth: accessLevel === "RESTRICTED" ? 2 : 1,
                      }}
                    >
                      Agenda Restrita
                    </button>

                    <span style={getAccessBadgeStyle(accessLevel)}>
                      Selecionado: {accessLevel ? fmtAccessLabel(accessLevel) : "—"}
                    </span>
                  </div>

                  <label style={{ display: "grid", gap: 6 }}>
                    <span style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>
                      Tipo de comando
                    </span>
                    <select
                      value={commandType}
                      onChange={(e) => {
                        const nextType = e.target.value as AgendaCommandType;
                        setCommandType(nextType);
                        if (!["META", "MISSAO", "OBJETIVO"].includes(nextType)) {
                          setQuantidadeAlvo("");
                          setUnidadeAlvo("");
                        }
                      }}
                      disabled={saving || uploading}
                      style={UI.input}
                    >
                      <option value="AGENDA">Agenda / Atividade</option>
                      <option value="EVENTO">Evento</option>
                      <option value="MISSAO">Missão</option>
                      <option value="COMUNICADO">Comunicado</option>
                      <option value="META">Meta</option>
                      <option value="OBJETIVO">Objetivo</option>
                    </select>
                  </label>

                  {["META", "MISSAO", "OBJETIVO"].includes(commandType) && (
                    <div style={UI.softCard}>
                      <div style={{ display: "grid", gap: 6 }}>
                        <div style={{ fontWeight: 900, color: "#f2f2f2", fontSize: 16 }}>
                          Resultado esperado
                        </div>
                        <div style={{ color: "rgba(242,242,242,0.68)", fontSize: 13, lineHeight: 1.6 }}>
                          {commandType === "META"
                            ? "Obrigatório: defina quanto precisa ser alcançado, como será medido e até quando."
                            : "Opcional: preencha quando esta ação tiver um resultado numérico a ser alcançado."}
                        </div>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                          gap: 12,
                          marginTop: 12,
                        }}
                      >
                        <label style={{ display: "grid", gap: 6 }}>
                          <span style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>
                            Quantidade esperada {commandType === "META" ? "*" : "(opcional)"}
                          </span>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={quantidadeAlvo}
                            onChange={(e) => setQuantidadeAlvo(e.target.value)}
                            placeholder="Ex.: 100"
                            style={UI.input}
                            disabled={saving || uploading}
                          />
                        </label>

                        <label style={{ display: "grid", gap: 6 }}>
                          <span style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>
                            Unidade de medida {commandType === "META" ? "*" : "(opcional)"}
                          </span>
                          <input
                            value={unidadeAlvo}
                            onChange={(e) => setUnidadeAlvo(e.target.value)}
                            placeholder="Ex.: cadastros, visitas, pessoas"
                            maxLength={80}
                            style={UI.input}
                            disabled={saving || uploading}
                          />
                        </label>
                      </div>

                      <div style={{ marginTop: 10, color: "#d4b05a", fontSize: 12, fontWeight: 800 }}>
                        O prazo será definido nos campos Data Fim e Hora Fim abaixo.
                      </div>
                    </div>
                  )}

                  <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título *" style={UI.input} />

                  <textarea
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Descrição (opcional)"
                    rows={4}
                    style={UI.textarea}
                  />

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <div style={{ display: "grid", gap: 6 }}>
                      <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>Data Início</div>
                      <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} style={UI.input} />
                    </div>

                    <div style={{ display: "grid", gap: 6 }}>
                      <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>Hora Início</div>
                      <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} style={UI.input} />
                    </div>

                    <div style={{ display: "grid", gap: 6 }}>
                      <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>Data Fim</div>
                      <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} style={UI.input} />
                    </div>

                    <div style={{ display: "grid", gap: 6 }}>
                      <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 12 }}>Hora Fim</div>
                      <input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} style={UI.input} />
                    </div>
                  </div>

                  <div style={UI.softCard}>
                    <div style={{ display: "grid", gap: 8 }}>
                      <div style={{ fontWeight: 900, color: "#f2f2f2", fontSize: 18 }}>📎 Anexos da Agenda</div>

                      <div style={{ color: "rgba(242,242,242,0.68)", fontSize: 13, lineHeight: 1.7 }}>
                        Materiais não são autônomos. Tudo deve existir como anexo vinculado à Agenda.
                        <br />
                        Limites: <b>máximo {MAX_FILES_PER_UPLOAD}</b> por vez, até <b>{MAX_FILE_SIZE_MB} MB</b> por arquivo.
                        <br />
                        Extensões aceitas: <b>{ALLOWED_EXTENSIONS.join(", ")}</b>.
                      </div>

                      <input
                        id="new-post-asset-picker"
                        type="file"
                        multiple
                        style={{ display: "none" }}
                        onChange={(e) => onPickFiles(e.target.files)}
                        disabled={saving || uploading}
                      />

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                        <button type="button" className="gp-btn" onClick={() => openHiddenPicker("new-post-asset-picker")} disabled={saving || uploading}>
                          Anexar material
                        </button>

                        {newFiles.length > 0 && (
                          <>
                            <span style={getAccessBadgeStyle(accessLevel)}>
                              Selecionados: {newFiles.length}
                            </span>

                            <button
                              className="gp-btn"
                              onClick={() => {
                                setNewFiles([]);
                                setUploadMsg(null);
                                const el = document.getElementById("new-post-asset-picker") as HTMLInputElement | null;
                                if (el) el.value = "";
                              }}
                              disabled={saving || uploading}
                              style={{ opacity: 0.95 }}
                            >
                              Limpar
                            </button>
                          </>
                        )}
                      </div>

                      {uploadMsg && (
                        <div style={{ marginTop: 2, color: "#d4b05a", fontWeight: 800, fontSize: 12 }}>{uploadMsg}</div>
                      )}

                      <div style={{ color: "rgba(242,242,242,0.56)", fontSize: 12 }}>
                        Observação: os anexos serão enviados após a criação do item, pois o processo depende do <b>agenda_id</b>.
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div style={{ border: "1px solid rgba(255, 107, 107, 0.24)", background: "rgba(120, 24, 24, 0.18)", color: "#ffb0b0", borderRadius: 14, padding: "12px 14px", fontWeight: 800, fontSize: 13 }}>
                      {error}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <button type="button" className="gp-btn" onClick={() => { resetForm(); navigate("/agenda"); }} disabled={saving || uploading}>
                      Cancelar
                    </button>
                    <button type="button" className="gp-btn" onClick={onCreate} disabled={saving || uploading}>
                      {saving || uploading ? "Salvando..." : "Publicar"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div style={UI.container}>
      <div style={UI.pageShell}>
        <section style={{ ...UI.heroCard, order: -40 }}>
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
              <div style={UI.eyebrow}>{agendaUserCopy.eyebrow}</div>
              <h1 style={UI.title}>{agendaUserCopy.title}</h1>
              <p style={UI.subtitle}>{agendaUserCopy.description}</p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              {hasAnyRole(roles, ["CIO", "CIO_ADJ", "COORD_GERAL"]) && (
  <button
    className="gp-btn"
    onClick={() => navigate("/dashboard")}
  >
    Voltar
  </button>
)}

              {canPostAgenda && (
                <button className="gp-btn" onClick={() => navigate("/agenda?modo=novo")}>
                  Nova postagem
                </button>
              )}
            </div>
          </div>

          <UserContextBar />

          <AgendaWelcome
            variant="INTERNAL"
            role={roles[0] ?? null}
            missionsAnchor="agenda-missoes"
            videoUrl={welcomeConfig?.videoUrl ?? null}
            instagramUrl={welcomeConfig?.instagram_url ?? null}
            viewerKey={sessionUserId}
          />

          {canPostAgenda &&
            (agendaAccessMode === "SUPERIOR" ? (
              <details
                style={{
                  ...UI.softCard,
                  marginTop: 16,
                }}
              >
                <summary
                  style={{
                    cursor: "pointer",
                    color: "#d3a028",
                    fontWeight: 900,
                  }}
                >
                  Configurar recepção da Agenda
                </summary>
                <div style={{ marginTop: 14 }}>
                  <AgendaWelcomeManager onSaved={() => void refreshWelcomeConfig()} />
                </div>
              </details>
            ) : (
              <AgendaWelcomeManager onSaved={() => void refreshWelcomeConfig()} />
            ))}

          {agendaAccessMode === "SUPERIOR" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 12,
                marginTop: 18,
              }}
            >
              {renderResumoCard("Pendentes de decisão", String(agendaExecutiveDecisionItems.length), "Top 5 priorizado pela inteligência")}
              {renderResumoCard(
                "Em risco",
                String(agendaOperationalIntelligence.overdueActive.length + agendaOperationalIntelligence.unscheduledRows.length),
                "vencidas no histórico ou sem data"
              )}
              {renderResumoCard(
                "Sem ciência",
                String(
                  Number(agendaDecisionFunnel.find((item) => item.label === "Em andamento sem ciência")?.value ?? 0) +
                    agendaOperationalIntelligence.restrictedWithoutScience.length
                ),
                "confirmação formal pendente"
              )}
              {renderResumoCard(
                "Próximas críticas",
                String(agendaDecisionFunnel.find((item) => item.label === "Próximas sem anexo")?.value ?? 0),
                "agenda futura sem material"
              )}
            </div>
          )}

          {canAccessTerritorios && (
            <div
              style={{
                ...UI.softCard,
                marginTop: 16,
                display: "flex",
                justifyContent: "space-between",
                gap: 16,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: 6, minWidth: 260 }}>
                <div style={{ ...UI.eyebrow, fontSize: 12 }}>
                  {isOperationalTerritorialProfile ? "Seu trabalho em campo" : "Sua área de atuação"}
                </div>
                <div style={{ color: "#f2f2f2", fontSize: 22, fontWeight: 900, lineHeight: 1.1 }}>
                  {isOperationalTerritorialProfile ? "Meus territórios" : "Territórios da minha área"}
                </div>
                <div style={{ color: "rgba(242,242,242,0.72)", fontSize: 14, lineHeight: 1.55, maxWidth: 760 }}>
                  {isOperationalTerritorialProfile
                    ? "Consulte as áreas sob sua responsabilidade e registre as visitas e atividades que você realizou."
                    : "Acompanhe os territórios da sua área e mantenha o trabalho da equipe organizado e atualizado."}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <span
                  style={{
                    ...UI.badgeBase,
                    color: "#8fe4ff",
                    background: "rgba(55,122,160,0.18)",
                    borderColor: "rgba(103,186,224,0.26)",
                  }}
                >
                  {isOperationalTerritorialProfile ? "Pronto para atuar" : "Área disponível"}
                </span>
                <button
                  className="gp-btn"
                  onClick={() => {
                    if (!canAccessTerritorios) return;
                    navigate("/territorios");
                  }}
                >
                  {isOperationalTerritorialProfile ? "Acessar meus territórios" : "Acompanhar territórios"}
                </button>
              </div>
            </div>
          )}
        </section>

        {!modoNovo && !loading && !error && canDeleteOrArchiveAsset && (
          <section style={{ ...UI.sectionCard, order: -10 }}>
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gap: 8 }}>
                <div style={UI.eyebrow}>Filtros reais</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Controle operacional</div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(260px, 1.8fr) auto repeat(3, minmax(180px, 1fr)) auto",
                gap: 12,
                alignItems: "center",
              }}
            >
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applySearch();
                  }
                }}
                placeholder="Buscar por título ou descrição..."
                style={UI.input}
              />

              <button className="gp-btn" onClick={applySearch}>
                Buscar
              </button>

              <select
                value={accessFilter}
                onChange={(e) => setAccessFilter(e.target.value as "ALL" | AccessLevel)}
                style={UI.input}
              >
                <option value="ALL">Todos os públicos</option>
                <option value="PUBLIC">Somente públicas</option>
                <option value="RESTRICTED">Somente restritas</option>
              </select>

              <select
                value={derivedFilter}
                onChange={(e) => setDerivedFilter(e.target.value as "ALL" | DerivedStatus)}
                style={UI.input}
              >
                <option value="ALL">Todo status derivado</option>
                <option value="TODAY">Hoje</option>
                <option value="IN_PROGRESS">Em andamento</option>
                <option value="UPCOMING">Próximo</option>
                <option value="OVERDUE">Vencido</option>
                <option value="UNSCHEDULED">Sem data</option>
                <option value="ARCHIVED">Arquivado</option>
              </select>

              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
                style={UI.input}
              >
                <option value="ALL">Todo período</option>
                <option value="TODAY">Hoje</option>
                <option value="NEXT_7">Próximos 7 dias</option>
                <option value="NEXT_30">Próximos 30 dias</option>
              </select>

              <button className="gp-btn" onClick={resetFilters}>
                Limpar filtros
              </button>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <div
                style={{
                  ...UI.badgeBase,
                  color: "#f2f2f2",
                  background: "rgba(211,160,40,0.08)",
                  borderColor: "rgba(211,160,40,0.16)",
                  justifyContent: "center",
                }}
              >
                {`${operationalItems.length} operacionais • ${historicalItems.length} histórico`}
              </div>

              {!isPublicMode ? (
                <div
                  style={{
                    ...UI.badgeBase,
                    color: isAgendaGestao ? "#9be7bf" : "#f2f2f2",
                    background: isAgendaGestao ? "rgba(42,136,84,0.14)" : "rgba(255,255,255,0.06)",
                    borderColor: isAgendaGestao ? "rgba(91,191,130,0.20)" : "rgba(255,255,255,0.10)",
                    justifyContent: "center",
                  }}
                >
                  {loadingRoles
                    ? "Preparando seu acesso..."
                    : isAgendaGestao
                      ? "Você pode organizar e publicar ações"
                      : "Acompanhe e confirme suas ações"}
                </div>
              ) : (
                <div
                  style={{
                    ...UI.badgeBase,
                    color: "#9be7bf",
                    background: "rgba(42,136,84,0.14)",
                    borderColor: "rgba(91,191,130,0.20)",
                    justifyContent: "center",
                  }}
                >
                  Leitura pública
                </div>
              )}
            </div>

            {isPublicMode && (
              <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13 }}>
                Acesso público: leitura da Agenda pública e abertura/download de anexos permitidos.
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 13 }}>
                Página <b>{currentPage}</b> de <b>{totalPages}</b> • {totalRows} item(ns) encontrado(s)
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="gp-btn" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={loading || currentPage <= 1}>
                  Anterior
                </button>
                <button className="gp-btn" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={loading || currentPage >= totalPages}>
                  Próxima
                </button>
              </div>
            </div>

            {error && (
              <div
                style={{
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
            </div>
          </section>
        )}

        {!modoNovo && !loading && !error && agendaAccessMode === "SUPERIOR" && (
          <section style={{ ...UI.sectionCard, order: -30 }}>
            <div style={{ display: "grid", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={UI.eyebrow}>Decisão executiva</div>
                  <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Decisões necessárias agora</div>
                  <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13, lineHeight: 1.6 }}>
                    Leitura direta das pendências que exigem ação superior. As ações formais continuam no item operacional para preservar rastreabilidade.
                  </div>
                </div>

                <span
                  style={{
                    ...UI.badgeBase,
                    color: agendaExecutiveDecisionItems.length > 0 ? "#ffd58a" : "#9be7bf",
                    background: agendaExecutiveDecisionItems.length > 0 ? "rgba(160,115,19,0.16)" : "rgba(42,136,84,0.16)",
                    borderColor: agendaExecutiveDecisionItems.length > 0 ? "rgba(211,160,40,0.24)" : "rgba(91,191,130,0.22)",
                  }}
                >
                  {agendaExecutiveDecisionItems.length} decisão(ões) pendente(s)
                </span>
              </div>

              {agendaExecutiveDecisionItems.length === 0 ? (
                <div
                  style={{
                    borderRadius: 16,
                    border: "1px solid rgba(91,191,130,0.18)",
                    background: "rgba(42,136,84,0.10)",
                    padding: 16,
                    color: "#9be7bf",
                    fontWeight: 900,
                  }}
                >
                  Nenhuma situação crítica precisa da sua atenção neste momento.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {agendaExecutiveDecisionItems.slice(0, 3).map((item, index) => (
                    <div
                      key={`decision-now-${item.key}`}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "auto minmax(0, 1fr) auto",
                        gap: 12,
                        alignItems: "center",
                        borderRadius: 16,
                        border: "1px solid rgba(211,160,40,0.14)",
                        background: "rgba(4,18,15,0.44)",
                        padding: "12px 14px",
                      }}
                    >
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 999,
                          display: "grid",
                          placeItems: "center",
                          color: "#04120f",
                          background: "#d3a028",
                          fontWeight: 900,
                        }}
                      >
                        {index + 1}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <span
                            style={{
                              ...UI.badgeBase,
                              padding: "4px 10px",
                              color: "#ffd58a",
                              background: "rgba(160,115,19,0.16)",
                              borderColor: "rgba(211,160,40,0.24)",
                            }}
                          >
                            {item.badge}
                          </span>
                          <strong style={{ color: "#f2f2f2" }}>{item.title}</strong>
                        </div>

                        <div style={{ marginTop: 6, color: "#d3a028", fontWeight: 900 }}>
                          {item.row.titulo ?? "Agenda sem título"}
                        </div>

                        <div style={{ marginTop: 4, color: "rgba(242,242,242,0.62)", fontSize: 12, lineHeight: 1.45 }}>
                          {item.helper}
                        </div>
                      </div>

                      <button
                        className="gp-btn"
                        onClick={async () => {
                          setOpenAgendaId(item.row.id);
                          await loadAssetsForAgenda(item.row.id);
                          void logAgendaConsumptionEvent(item.row.id, "AGENDA_VIEW");
                        }}
                      >
                        Abrir item
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {!modoNovo && !loading && !error && agendaAccessMode === "SUPERIOR" && (
          <section style={{ ...UI.sectionCard, order: -20 }}>
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ ...UI.softCard, display: "grid", gap: 12 }}>
                <div style={{ display: "grid", gap: 4 }}>
                  <div style={{ fontWeight: 900, color: "#f2f2f2", fontSize: 20 }}>Funil de decisão da Agenda</div>
                  <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13, lineHeight: 1.6 }}>
                    Veja primeiro as situações que mais precisam da sua atenção e escolha onde agir agora.
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                    gap: 12,
                  }}
                >
                  {agendaDecisionFunnel.map((item) => (
                    <div
                      key={item.label}
                      style={{
                        ...UI.statCard,
                        minHeight: 112,
                        borderColor: item.value > 0 ? "rgba(211,160,40,0.28)" : "rgba(91,191,130,0.18)",
                        background: item.value > 0 ? "rgba(160,115,19,0.12)" : "rgba(42,136,84,0.10)",
                      }}
                    >
                      <div style={UI.statLabel}>{item.label}</div>
                      <div style={UI.statValue}>{item.value}</div>
                      <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 12, lineHeight: 1.45 }}>
                        {item.helper}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "grid", gap: 4 }}>
                    <div style={{ fontWeight: 900, color: "#f2f2f2", fontSize: 18 }}>Top 5 para decisão executiva</div>
                    <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 13, lineHeight: 1.6 }}>
                      Priorização automática por risco operacional. Não duplica anexos nem ações: abre o item direto na Lista Operacional.
                    </div>
                  </div>

                  {agendaExecutiveDecisionItems.length === 0 ? (
                    <div
                      style={{
                        borderRadius: 16,
                        border: "1px solid rgba(91,191,130,0.18)",
                        background: "rgba(42,136,84,0.10)",
                        padding: 14,
                        color: "#9be7bf",
                        fontWeight: 900,
                      }}
                    >
                      Nenhum gargalo crítico identificado nos itens operacionais visíveis.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 10 }}>
                      {agendaExecutiveDecisionItems.map((item, index) => (
                        <div
                          key={item.key}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "auto minmax(0, 1fr) auto",
                            gap: 12,
                            alignItems: "center",
                            borderRadius: 16,
                            border: "1px solid rgba(211,160,40,0.14)",
                            background: "rgba(4,18,15,0.44)",
                            padding: "12px 14px",
                          }}
                        >
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 999,
                              display: "grid",
                              placeItems: "center",
                              color: "#04120f",
                              background: "#d3a028",
                              fontWeight: 900,
                            }}
                          >
                            {index + 1}
                          </div>

                          <div style={{ display: "grid", gap: 5, minWidth: 0 }}>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              <span
                                style={{
                                  ...UI.badgeBase,
                                  color: "#ffd58a",
                                  background: "rgba(160,115,19,0.16)",
                                  borderColor: "rgba(211,160,40,0.24)",
                                  padding: "4px 10px",
                                  fontSize: 11,
                                }}
                              >
                                {item.badge}
                              </span>
                              <strong style={{ color: "#f2f2f2" }}>{item.title}</strong>
                            </div>

                            <div style={{ color: "rgba(242,242,242,0.74)", fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {item.row.titulo ?? "Agenda sem título"}
                            </div>

                            <div style={{ color: "rgba(242,242,242,0.58)", fontSize: 12, lineHeight: 1.45 }}>
                              {item.helper} • {fmtAccessLabel(item.row.access_level)} • {fmtDateTimeCompactBR(item.row.data_inicio)}
                            </div>
                          </div>

                          <button
                            className="gp-btn"
                            onClick={async () => {
                              setOpenAgendaId(item.row.id);
                              await ensureAssetsLoaded(item.row.id);
                              window.setTimeout(() => {
                                document
                                  .getElementById(`agenda-row-${item.row.id}`)
                                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }, 80);
                            }}
                          >
                            Abrir item
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ color: "rgba(242,242,242,0.58)", fontSize: 12, lineHeight: 1.6 }}>
                  Regra de campo: agenda vigente aparece na operação; agenda vencida sai da operação e fica apenas no histórico para decisão superior.
                </div>
              </div>
            </div>
          </section>
        )}

        {!modoNovo && !loading && !error && (
          <section
            style={{
              ...UI.sectionCard,
              display: agendaAccessMode === "SUPERIOR" ? "none" : undefined,
            }}
          >
            {agendaAccessMode === "SUPERIOR" ? (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={UI.eyebrow}>Avaliação superior</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
                  Painel de desempenho estratégico
                </div>
                <div style={{ color: "rgba(242,242,242,0.72)", fontSize: 14, lineHeight: 1.6, maxWidth: 940 }}>
                  Acompanhe os resultados, o ritmo das equipes e os sinais de atenção para decidir com mais segurança.
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  {renderResumoCard(
                    "Semáforo",
                    loadingMissaoData ? "..." : missaoData?.semaforo ?? "SEM DADO",
                    "risco operacional"
                  )}
                  {renderResumoCard(
                    "Score",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalScoreOperacional),
                    "entrega + engajamento"
                  )}
                  {renderResumoCard(
                    "Produção",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalProducao30d),
                    "últimos 30 dias"
                  )}
                  {renderResumoCard(
                    "Cadastros",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalCadastros30d),
                    "contribuição territorial"
                  )}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  {renderResumoCard(
                    "Comprometimento",
                    loadingMissaoData ? "..." : missaoData?.comparativoPosIndicacao ?? "SEM BASE COMPARATIVA",
                    "pós-indicação"
                  )}
                  {renderResumoCard(
                    "Ranking",
                    "Painel superior",
                    "comparativo global"
                  )}
                  {renderResumoCard(
                    "Tendência",
                    loadingMissaoData
                      ? "..."
                      : missaoData?.diasSemProduzir == null
                        ? "SEM DADO"
                        : missaoData.diasSemProduzir <= 7
                          ? "ATIVA"
                          : "ATENÇÃO",
                    "ritmo recente"
                  )}
                  {renderResumoCard(
                    "Interações",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalInteracoesAgenda),
                    "agenda e comunicação"
                  )}
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#ffd58a",
                      background: "rgba(160,115,19,0.16)",
                      borderColor: "rgba(211,160,40,0.24)",
                    }}
                  >
                    Visão exclusiva da liderança
                  </span>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#8fe4ff",
                      background: "rgba(55,122,160,0.18)",
                      borderColor: "rgba(103,186,224,0.26)",
                    }}
                  >
                    Informações atualizadas
                  </span>
                </div>
              </div>
            ) : agendaAccessMode === "INDICATED_OPERATIONAL" || agendaAccessMode === "FOLDER_COORDINATOR" ? (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={UI.eyebrow}>Pertencimento & entrega</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
                  Meu impacto no projeto
                </div>
                <div style={{ color: "rgba(242,242,242,0.72)", fontSize: 14, lineHeight: 1.6, maxWidth: 920 }}>
                  Acompanhe sua presença, suas entregas e a contribuição que você vem construindo junto com a equipe.
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: 12,
                  }}
                >
                  {renderResumoCard(
                    "Leituras Oficiais",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalLeituras),
                    "comunicados consumidos"
                  )}
                  {renderResumoCard(
                    "Participações",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalCiencia),
                    "ações registradas"
                  )}
                  {renderResumoCard(
                    "Presença",
                    loadingMissaoData
                      ? "..."
                      : missaoData?.diasSemProduzir == null
                        ? "Sem dado"
                        : missaoData.diasSemProduzir === 0
                          ? "Hoje"
                          : `${missaoData.diasSemProduzir} dia(s)`,
                    "última atividade"
                  )}
                  {renderResumoCard(
                    "Situação",
                    loadingMissaoData ? "..." : fmtSituacaoOperacional(missaoData?.semaforo),
                    "status operacional"
                  )}
                  {renderResumoCard(
                    "Contribuições",
                    loadingMissaoData ? "..." : formatMetricNumber(missaoData?.totalProducao30d),
                    "entregas registradas"
                  )}
                  {renderResumoCard(
                    "Tempo de Casa",
                    loadingMissaoData ? "..." : fmtTempoCasa(missaoData?.tempoCasaDias),
                    "tempo de contribuição"
                  )}
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#9be7bf",
                      background: "rgba(42,136,84,0.14)",
                      borderColor: "rgba(91,191,130,0.20)",
                    }}
                  >
                    Role ativa validada
                  </span>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#8fe4ff",
                      background: "rgba(55,122,160,0.18)",
                      borderColor: "rgba(103,186,224,0.26)",
                    }}
                  >
                    Pertencimento operacional
                  </span>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#ffd58a",
                      background: "rgba(160,115,19,0.16)",
                      borderColor: "rgba(211,160,40,0.24)",
                    }}
                  >
                    Detalhes analíticos restritos aos superiores
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={UI.eyebrow}>Missões & engajamento público</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
                  Evolução pública
                </div>
                <div style={{ color: "rgba(242,242,242,0.72)", fontSize: 14, lineHeight: 1.6, maxWidth: 900 }}>
                  Complete missões na Agenda, consuma materiais oficiais e acompanhe sua evolução até 300 pontos.
                  Esta régua pertence ao fluxo público de descoberta de talentos e indicação.
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  {renderResumoCard(
                    "Pontuação",
                    loadingMissaoData ? "..." : `${formatMetricNumber(missaoData?.pontuacao)} / ${MAX_PROGRESS_POINTS}`,
                    missaoData ? "progresso oficial" : "aguardando missão"
                  )}
                  {renderResumoCard(
                    "Status",
                    loadingMissaoData ? "..." : fmtProgressStatus(missaoData?.status, missaoData?.pontuacao),
                    "marco atual"
                  )}
                  {renderResumoCard(
                    "Próximo marco",
                    loadingMissaoData ? "..." : getNextProgressLabel(missaoData?.pontuacao),
                    getMissingPoints(missaoData?.pontuacao) === 0 ? "meta de 300 pontos alcançada" : "escada 0-50-100-150-200-250-300"
                  )}
                  {renderResumoCard(
                    "Faltam",
                    loadingMissaoData ? "..." : `${getMissingPoints(missaoData?.pontuacao)} pts`,
                    "para o próximo marco"
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: "#9be7bf",
                      background: "rgba(42,136,84,0.14)",
                      borderColor: "rgba(91,191,130,0.20)",
                    }}
                  >
                    Métricas públicas
                  </span>
                  <span
                    style={{
                      ...UI.badgeBase,
                      color: missaoData?.apto ? "#9be7bf" : "#8fe4ff",
                      background: missaoData?.apto ? "rgba(42,136,84,0.14)" : "rgba(55,122,160,0.18)",
                      borderColor: missaoData?.apto ? "rgba(91,191,130,0.20)" : "rgba(103,186,224,0.26)",
                    }}
                  >
                    {missaoData?.apto ? "Apto para análise" : "Acompanhamento em andamento"}
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

                {!modoNovo && !loading && !error && canDeleteOrArchiveAsset && (
          <section style={{ ...UI.sectionCard, padding: 20 }}>
            <div style={{ display: "grid", gap: 16 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 14,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={UI.eyebrow}>Gestão operacional</div>
                  <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Gestão Operacional recolhida</div>
                  <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13, lineHeight: 1.6 }}>
                    Ações em lote ficam recolhidas abaixo, dentro da mesma página, sem painel lateral e sem abrir aba separada.
                  </div>
                </div>

                <button className="gp-btn" onClick={() => setManagementDrawerOpen((prev) => !prev)}>
                  {managementDrawerOpen ? "Recolher gestão" : "Abrir gestão"}
                </button>
              </div>

              {managementDrawerOpen && (
                <div
                  style={{
                    ...UI.softCard,
                    display: "grid",
                    gap: 18,
                    borderColor: "rgba(211,160,40,0.18)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div style={{ display: "grid", gap: 6 }}>
                      <div style={UI.eyebrow}>Gestão operacional</div>
                      <div style={{ fontSize: 24, fontWeight: 900, color: "#d3a028" }}>Ações em lote</div>
                      <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13, lineHeight: 1.6 }}>
                        Arquivamento, exclusão e seleção em lote. O painel abre abaixo do bloco recolhido, mantendo a leitura na mesma página.
                      </div>
                    </div>

                    <button className="gp-btn" onClick={() => setManagementDrawerOpen(false)}>
                      Fechar
                    </button>
                  </div>

                  <div style={{ display: "grid", gap: 14 }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                        gap: 12,
                      }}
                    >
                      {renderResumoCard("Selecionadas", String(selectedRows.length), "itens marcados")}
                      {renderResumoCard("Operacionais", String(selectedOperationalIds.length), "seleção atual")}
                      {renderResumoCard("Histórico", String(selectedHistoricalIds.length), "seleção atual")}
                    </div>

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <button className="gp-btn" onClick={() => selectVisibleRows(activeAgendaTableItems)} disabled={batchBusy || activeAgendaTableItems.length === 0}>
                        Selecionar operacionais visíveis
                      </button>
                      <button className="gp-btn" onClick={() => clearVisibleRows(activeAgendaTableItems)} disabled={batchBusy || activeAgendaTableItems.length === 0}>
                        Limpar operacionais visíveis
                      </button>
                      {showHistorical && (
                        <>
                          <button className="gp-btn" onClick={() => selectVisibleRows(historicalItems)} disabled={batchBusy || historicalItems.length === 0}>
                            Selecionar histórico visível
                          </button>
                          <button className="gp-btn" onClick={() => clearVisibleRows(historicalItems)} disabled={batchBusy || historicalItems.length === 0}>
                            Limpar histórico visível
                          </button>
                        </>
                      )}
                      <button className="gp-btn" onClick={clearAllSelection} disabled={batchBusy || selectedRows.length === 0}>
                        Limpar seleção geral
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <button className="gp-btn" onClick={onBatchArchiveSelected} disabled={batchBusy || selectedRows.length === 0}>
                        {batchBusy ? "Processando..." : "Arquivar selecionadas"}
                      </button>
                      <button
                        className="gp-btn"
                        onClick={onBatchRemoveSelected}
                        disabled={batchBusy || selectedRows.length === 0}
                        style={{
                          borderColor: "rgba(255,107,107,0.28)",
                          color: "#ffd3d3",
                          background: "rgba(120,24,24,0.26)",
                        }}
                      >
                        {batchBusy ? "Processando..." : "Excluir selecionadas"}
                      </button>
                    </div>

                    <div style={{ color: "rgba(242,242,242,0.56)", fontSize: 12 }}>
                      Use as ações em lote somente para os itens que você selecionou. Revise a seleção antes de arquivar ou excluir.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

                {!loading && !error && activeAgendaTableItems.length === 0 && (
          <section id="agenda-missoes" style={UI.sectionCard}>
            <div style={{ color: "rgba(242,242,242,0.70)" }}>Nenhum item encontrado.</div>
          </section>
        )}

        {!loading && !error && activeAgendaTableItems.length > 0 && (
          <section id="agenda-missoes" style={UI.sectionCard}>
            <div style={{ display: "grid", gap: 14 }}>
              {!isPublicMode && <div style={UI.eyebrow}>Painel completo</div>}
              <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>{isPublicMode ? "Agenda pública em vigência" : "Funil operacional em vigência"}</div>

              <div style={UI.tableWrap}>
                <table style={UI.table}>
                  <thead>
                    <tr>
                      {canDeleteOrArchiveAsset && <th style={UI.th}>Lote</th>}
                      <th style={UI.th}>Título</th>
                      {isAgendaGestao && <th style={UI.th}>Público</th>}
                      <th style={UI.th}>Operação</th>
                      <th style={UI.th}>Início</th>
                      <th style={UI.th}>Fim</th>
                      <th style={{ ...UI.th, textAlign: "right" }}>Anexos</th>
                    </tr>
                  </thead>

                  <tbody>
                    {activeAgendaTableItems.map((it) => {
                      const isOpen = openAgendaId === it.id;
                      const assets = assetsByAgenda[it.id] ?? [];
                      const assetsLoading = assetsLoadingByAgenda[it.id] ?? false;
                      const derived = getDerivedStatus(it, new Date());

                      return (
                        <Fragment key={it.id}>
                          <tr id={`agenda-row-${it.id}`}>
                            {canDeleteOrArchiveAsset && (
                              <td style={UI.td}>
                                <input type="checkbox" checked={isSelected(it.id)} onChange={() => toggleSelect(it.id)} />
                              </td>
                            )}

                            <td style={UI.td}>
                              <div style={{ display: "grid", gap: 8 }}>
                                <span style={getAgendaCommandBadgeStyle(it)}>{getAgendaCommandLabel(it)}</span>
                                <div style={{ fontWeight: 900, color: "#f2f2f2" }}>{it.titulo ?? "-"}</div>
                                {it.quantidade_alvo != null && it.unidade_alvo ? (
                                  <div style={{ color: "#d4b05a", fontSize: 13, fontWeight: 900 }}>
                                    Resultado esperado: {it.quantidade_alvo} {it.unidade_alvo}
                                  </div>
                                ) : null}
                                {it.descricao ? (
                                  <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 13, lineHeight: 1.55 }}>
                                    {it.descricao}
                                  </div>
                                ) : null}
                              </div>
                            </td>

                            {isAgendaGestao && (
                              <td style={UI.td}>
                                <span style={getAccessBadgeStyle(it.access_level)}>{fmtAccessLabel(it.access_level)}</span>
                              </td>
                            )}

                            <td style={UI.td}>
                              <span style={getDerivedStatusBadgeStyle(derived)}>{fmtDerivedStatusLabel(derived)}</span>
                            </td>

                            <td style={UI.td}>{fmtDateTimeCompactBR(it.data_inicio)}</td>
                            <td style={UI.td}>{fmtDateTimeCompactBR(it.data_fim)}</td>

                            <td style={{ ...UI.td, textAlign: "right" }}>{renderAgendaActionButtons(it)}</td>
                          </tr>

                          {isOpen && (
                            <tr>
                              <td colSpan={canDeleteOrArchiveAsset ? (isAgendaGestao ? 7 : 6) : (isAgendaGestao ? 6 : 5)} style={{ ...UI.td, paddingTop: 0 }}>
                                <AssetListPanel
                                  agendaId={it.id}
                                  agendaTitle={it.titulo}
                                  governanceMode={getAgendaGovernanceMode(it, roles, isPublicMode, new Date())}
                                  governanceHelp={getGovernanceModeHelp(it, roles, isPublicMode, new Date())}
                                  assets={assets}
                                  assetsLoading={assetsLoading}
                                  isPublicMode={isPublicMode}
                                  canPostAgenda={canPostAgenda}
                                  canAttachAssets={canAttachAssetsToAgenda(it, roles, isPublicMode, new Date())}
                                  canDeleteOrArchiveAsset={canDeleteOrArchiveAsset}
                                  uploading={uploading}
                                  uploadMsg={uploadMsg}
                                  assetActionBusy={assetActionBusy}
                                  assetDownloadingId={assetDownloadingId}
                                  assetOpeningId={assetOpeningId}
                                  onRefresh={loadAssetsForAgenda}
                                  onOpenPicker={openHiddenPicker}
                                  onAddAssets={onAddAssetsToExistingAgenda}
                                  onArchive={onArchiveAsset}
                                  onDownload={onDownloadAsset}
                                  onOpen={onOpenAsset}
                                  setUploadMsg={setUploadMsg}
                                />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {isAgendaGestao && (
                <div style={{ color: "rgba(242,242,242,0.56)", fontSize: 12 }}>
                  “Público” indica quem pode acessar o conteúdo. “Operação” mostra a situação atual de cada ação.
                </div>
              )}
            </div>
          </section>
        )}

        {!modoNovo && !loading && !error && canViewHistorical && (
          <section style={UI.sectionCard}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "grid", gap: 8 }}>
                <div style={UI.eyebrow}>Histórico</div>
                <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Itens fora da operação</div>
                <div style={{ color: "rgba(242,242,242,0.64)", fontSize: 13 }}>
                  Itens vencidos e arquivados ficam aqui, separados da leitura operacional.
                </div>
              </div>

              <button className="gp-btn" onClick={() => setShowHistorical((v) => !v)}>
                {showHistorical ? "Ocultar histórico" : `Mostrar histórico (${historicalItems.length})`}
              </button>
            </div>
          </section>
        )}

        {!modoNovo && !loading && !error && canViewHistorical && showHistorical && (
          <section style={UI.sectionCard}>
            <div style={{ display: "grid", gap: 14 }}>
              <div style={UI.eyebrow}>Arquivo operacional</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>Histórico</div>

              {historicalItems.length === 0 ? (
                <div style={{ color: "rgba(242,242,242,0.70)" }}>Nenhum item histórico encontrado.</div>
              ) : (
                <div style={UI.tableWrap}>
                  <table style={UI.table}>
                    <thead>
                      <tr>
                        {canDeleteOrArchiveAsset && <th style={UI.th}>Lote</th>}
                        <th style={UI.th}>Título</th>
                        {isAgendaGestao && <th style={UI.th}>Público</th>}
                        <th style={UI.th}>Operação</th>
                        <th style={UI.th}>Início</th>
                        <th style={UI.th}>Fim</th>
                        <th style={{ ...UI.th, textAlign: "right" }}>Anexos</th>
                      </tr>
                    </thead>

                    <tbody>
                      {historicalItems.map((it) => {
                        const isOpen = openAgendaId === it.id;
                        const assets = assetsByAgenda[it.id] ?? [];
                        const assetsLoading = assetsLoadingByAgenda[it.id] ?? false;
                        const derived = getDerivedStatus(it, new Date());

                        return (
                          <Fragment key={it.id}>
                            <tr>
                              {canDeleteOrArchiveAsset && (
                                <td style={UI.td}>
                                  <input type="checkbox" checked={isSelected(it.id)} onChange={() => toggleSelect(it.id)} />
                                </td>
                              )}

                              <td style={UI.td}>
                                <div style={{ display: "grid", gap: 8 }}>
                                  <span style={getAgendaCommandBadgeStyle(it)}>{getAgendaCommandLabel(it)}</span>
                                  <div style={{ fontWeight: 900, color: "#f2f2f2" }}>{it.titulo ?? "-"}</div>
                                  {it.quantidade_alvo != null && it.unidade_alvo ? (
                                    <div style={{ color: "#d4b05a", fontSize: 13, fontWeight: 900 }}>
                                      Resultado esperado: {it.quantidade_alvo} {it.unidade_alvo}
                                    </div>
                                  ) : null}
                                  {it.descricao ? (
                                    <div style={{ color: "rgba(242,242,242,0.62)", fontSize: 13, lineHeight: 1.55 }}>
                                      {it.descricao}
                                    </div>
                                  ) : null}
                                </div>
                              </td>

                              {isAgendaGestao && (
                                <td style={UI.td}>
                                  <span style={getAccessBadgeStyle(it.access_level)}>{fmtAccessLabel(it.access_level)}</span>
                                </td>
                              )}

                              <td style={UI.td}>
                                <span style={getStatusBadgeStyle(it.status)}>{it.status ?? "-"}</span>
                              </td>

                              <td style={UI.td}>
                                <span style={getDerivedStatusBadgeStyle(derived)}>{fmtDerivedStatusLabel(derived)}</span>
                              </td>

                              <td style={UI.td}>{fmtDateTimeCompactBR(it.data_inicio)}</td>
                              <td style={UI.td}>{fmtDateTimeCompactBR(it.data_fim)}</td>

                              <td style={{ ...UI.td, textAlign: "right" }}>{renderAgendaActionButtons(it)}</td>
                            </tr>

                            {isOpen && (
                              <tr>
                                <td colSpan={canDeleteOrArchiveAsset ? (isAgendaGestao ? 7 : 6) : (isAgendaGestao ? 6 : 5)} style={{ ...UI.td, paddingTop: 0 }}>
                                  <AssetListPanel
                                    agendaId={it.id}
                                    agendaTitle={it.titulo}
                                    governanceMode={getAgendaGovernanceMode(it, roles, isPublicMode, new Date())}
                                    governanceHelp={getGovernanceModeHelp(it, roles, isPublicMode, new Date())}
                                    assets={assets}
                                    assetsLoading={assetsLoading}
                                    isPublicMode={isPublicMode}
                                    canPostAgenda={canPostAgenda}
                                    canAttachAssets={canAttachAssetsToAgenda(it, roles, isPublicMode, new Date())}
                                    canDeleteOrArchiveAsset={canDeleteOrArchiveAsset}
                                    uploading={uploading}
                                    uploadMsg={uploadMsg}
                                    assetActionBusy={assetActionBusy}
                                    assetDownloadingId={assetDownloadingId}
                                    assetOpeningId={assetOpeningId}
                                    onRefresh={loadAssetsForAgenda}
                                    onOpenPicker={openHiddenPicker}
                                    onAddAssets={onAddAssetsToExistingAgenda}
                                    onArchive={onArchiveAsset}
                                    onDownload={onDownloadAsset}
                                    onOpen={onOpenAsset}
                                    setUploadMsg={setUploadMsg}
                                  />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        <div style={{ color: "rgba(242,242,242,0.54)", fontSize: 12 }}>
          Mantenha suas leituras e confirmações em dia para que sua contribuição seja reconhecida corretamente.
        </div>
      </div>
    </div>
  );
}
