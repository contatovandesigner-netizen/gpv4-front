import { supabase } from "./supabase";

export type AgendaPublicEventType =
  | "READ"
  | "OPEN"
  | "DOWNLOAD"
  | "ACKNOWLEDGED"
  | "PARTICIPATED";

type RegistrarEventoPublicoAgendaParams = {
  eventType: AgendaPublicEventType;
  agendaId: string;
  agendaAssetId?: string | null;
};

type RegistrarDownloadMaterialParams = {
  agendaId?: string | null;
  agendaAssetId?: string | null;
  storagePath?: string | null;
  titulo?: string | null;
};

export function getCadastroEmailPublico() {
  return localStorage.getItem("cadastro_email")?.trim().toLowerCase() || null;
}

export function getCadastroTipoPublico() {
  return localStorage.getItem("cadastro_tipo")?.trim() || null;
}

function getDeviceLabel() {
  const ua = navigator.userAgent.toLowerCase();

  if (/mobile|android|iphone|ipod/.test(ua)) return "MOBILE";
  if (/ipad|tablet/.test(ua)) return "TABLET";

  return "DESKTOP";
}

function getErrorProperty(error: unknown, property: "code" | "message" | "details") {
  if (typeof error !== "object" || error === null || !(property in error)) {
    return "";
  }

  return String(error[property as keyof typeof error] ?? "").toLowerCase();
}

function isDuplicateEngagementError(error: unknown) {
  const code = getErrorProperty(error, "code");
  const message = getErrorProperty(error, "message");
  const details = getErrorProperty(error, "details");

  return (
    code === "23505" ||
    message.includes("duplicate key value") ||
    details.includes("already exists") ||
    details.includes("uq_gp_public_engagement_unique_event")
  );
}

export async function registrarEventoPublicoAgenda({
  eventType,
  agendaId,
  agendaAssetId = null,
}: RegistrarEventoPublicoAgendaParams): Promise<true> {
  const publicEmail = getCadastroEmailPublico();

  if (!publicEmail) {
    throw new Error("Cadastro público não identificado para registrar o evento.");
  }

  if (!agendaId) {
    throw new Error("Agenda não identificada para registrar o evento.");
  }

  const { error } = await supabase
    .schema("gp")
    .rpc("rpc_registrar_engajamento_publico", {
      p_agenda_id: agendaId,
      p_asset_id: agendaAssetId,
      p_event_type: eventType,
      p_public_email: publicEmail,
      p_public_tipo: getCadastroTipoPublico(),
      p_user_agent: navigator.userAgent,
      p_device_label: getDeviceLabel(),
    });

  if (error) {
    if (isDuplicateEngagementError(error)) {
      console.info(
        "[AGENDA_PUBLICA] evento público já registrado. Seguindo normalmente.",
        {
          eventType,
          agendaId,
          agendaAssetId,
        }
      );

      return true;
    }

    console.error(
      "[AGENDA_PUBLICA] erro ao registrar evento público via RPC:",
      error
    );

    throw new Error("Não foi possível registrar o evento público da agenda.", {
      cause: error,
    });
  }

  return true;
}

export async function registrarDownloadMaterial(
  params: RegistrarDownloadMaterialParams
): Promise<true> {
  if (!params.agendaId) {
    throw new Error("Agenda não identificada para registrar o download.");
  }

  return registrarEventoPublicoAgenda({
    eventType: "DOWNLOAD",
    agendaId: params.agendaId,
    agendaAssetId: params.agendaAssetId ?? null,
  });
}
