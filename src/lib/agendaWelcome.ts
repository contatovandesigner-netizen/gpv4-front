import { supabase } from "./supabase";

export type AgendaWelcomeConfig = {
  id: string;
  instagram_url: string | null;
  video_file_name: string | null;
  video_file_type: string | null;
  video_storage_path: string | null;
  updated_at: string | null;
};

export type ResolvedAgendaWelcome = AgendaWelcomeConfig & {
  videoUrl: string | null;
};

export const AGENDA_WELCOME_BUCKET = "gp-agenda-welcome";
export const AGENDA_WELCOME_MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const AGENDA_WELCOME_ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime"] as const;
export const AGENDA_WELCOME_ALLOWED_VIDEO_EXTENSIONS = ["mp4", "mov"] as const;

export function normalizeInstagramUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProtocol);
  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol !== "https:" || (host !== "instagram.com" && host !== "www.instagram.com")) {
    throw new Error("Use um link HTTPS oficial de instagram.com.");
  }

  parsed.hash = "";
  return parsed.toString().replace(/\/$/, "");
}

export function validateWelcomeVideo(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (!AGENDA_WELCOME_ALLOWED_VIDEO_EXTENSIONS.includes(extension as "mp4" | "mov")) {
    return "Formato inválido. Selecione um vídeo MP4 ou MOV.";
  }

  if (!AGENDA_WELCOME_ALLOWED_VIDEO_TYPES.includes(file.type as "video/mp4" | "video/quicktime")) {
    return "O tipo real do arquivo não corresponde a MP4 ou MOV.";
  }

  if (file.size > AGENDA_WELCOME_MAX_VIDEO_BYTES) {
    return "O vídeo ultrapassa o limite de 30 MB.";
  }

  return null;
}

export async function loadAgendaWelcome(): Promise<ResolvedAgendaWelcome | null> {
  const { data, error } = await supabase
    .schema("gp")
    .from("gp_agenda_welcome_config")
    .select("id,instagram_url,video_file_name,video_file_type,video_storage_path,updated_at")
    .eq("active", true)
    .is("archived_at", null)
    .maybeSingle();

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return null;
    throw new Error(`Falha ao carregar a recepção da Agenda: ${error.message}`);
  }

  if (!data) return null;
  const config = data as AgendaWelcomeConfig;
  let videoUrl: string | null = null;

  if (config.video_storage_path) {
    const { data: signed, error: signedError } = await supabase.storage
      .from(AGENDA_WELCOME_BUCKET)
      .createSignedUrl(config.video_storage_path, 60 * 60);

    if (signedError) {
      throw new Error(`Falha ao preparar o vídeo de boas-vindas: ${signedError.message}`);
    }

    videoUrl = signed.signedUrl;
  }

  return { ...config, videoUrl };
}
