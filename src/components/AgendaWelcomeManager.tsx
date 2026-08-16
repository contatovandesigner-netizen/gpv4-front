import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { supabase } from "../lib/supabase";
import {
  AGENDA_WELCOME_BUCKET,
  loadAgendaWelcome,
  normalizeInstagramUrl,
  validateWelcomeVideo,
  type ResolvedAgendaWelcome,
} from "../lib/agendaWelcome";

type SaveResult = { old_storage_path?: string | null };

const styles: Record<string, CSSProperties> = {
  card: { border: "1px solid rgba(211,160,40,0.18)", borderRadius: 20, padding: 18, background: "rgba(4,18,15,0.64)", display: "grid", gap: 16 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 },
  field: { display: "grid", gap: 7 },
  input: { width: "100%", minHeight: 46, padding: "0 12px", borderRadius: 12, border: "1px solid rgba(211,160,40,0.22)", background: "rgba(2,14,12,0.72)", color: "#f2f2f2", boxSizing: "border-box" },
  button: { border: "1px solid rgba(211,160,40,0.65)", borderRadius: 12, padding: "10px 14px", background: "transparent", color: "#f1bd35", fontWeight: 800, cursor: "pointer" },
  note: { color: "rgba(242,242,242,0.64)", fontSize: 13, lineHeight: 1.5 },
};

function safeSegment(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "video";
}

export default function AgendaWelcomeManager({ onSaved }: { onSaved?: () => void }) {
  const [instagram, setInstagram] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [current, setCurrent] = useState<ResolvedAgendaWelcome | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const loadEditor = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const config = await loadAgendaWelcome();
      setCurrent(config);
      setInstagram(config?.instagram_url ?? "");
      setVideo(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao carregar a configuração.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadEditor(); }, [loadEditor]);

  async function save() {
    const videoError = video ? validateWelcomeVideo(video) : null;
    if (videoError) { setMessage(videoError); return; }

    let instagramUrl: string | null;
    try { instagramUrl = normalizeInstagramUrl(instagram); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Instagram inválido."); return; }

    setSaving(true);
    setMessage(null);
    let uploadedPath: string | null = null;

    try {
      if (video) {
        uploadedPath = `welcome/global/${crypto.randomUUID()}-${safeSegment(video.name)}`;
        const { error } = await supabase.storage.from(AGENDA_WELCOME_BUCKET).upload(uploadedPath, video, { upsert: false, contentType: video.type });
        if (error) throw new Error(`Falha no upload: ${error.message}`);
      }

      const { data, error } = await supabase.schema("gp").rpc("rpc_upsert_agenda_welcome_config", {
        p_instagram_url: instagramUrl,
        p_file_name: video?.name ?? null,
        p_file_type: video?.type ?? null,
        p_storage_path: uploadedPath,
      });
      if (error) throw new Error(`Falha ao salvar a recepção: ${error.message}`);

      const result = data as SaveResult | null;
      if (result?.old_storage_path) {
        const { error: cleanupError } = await supabase.storage.from(AGENDA_WELCOME_BUCKET).remove([result.old_storage_path]);
        if (cleanupError) console.warn("[AGENDA_WELCOME] vídeo anterior arquivado, mas o arquivo não foi removido:", cleanupError);
      }

      await loadEditor();
      setMessage("Recepção atualizada com sucesso.");
      onSaved?.();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from(AGENDA_WELCOME_BUCKET).remove([uploadedPath]);
      setMessage(error instanceof Error ? error.message : "Falha ao salvar a recepção.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={styles.card} aria-label="Configuração da recepção da Agenda">
      <div>
        <div style={{ color: "#d3a028", fontSize: 12, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase" }}>Recepção da Agenda</div>
        <h3 style={{ margin: "6px 0", color: "#f2f2f2" }}>Vídeo e Instagram</h3>
        <div style={styles.note}>Envie diretamente pelo aplicativo um vídeo MP4 ou MOV de até 30 MB. O limite geral de anexos permanece em 20 MB.</div>
      </div>

      {loading ? <div style={styles.note}>Carregando configuração...</div> : (
        <div style={styles.grid}>
          <label style={styles.field}>
            <span style={{ color: "#f2f2f2", fontWeight: 800 }}>Instagram institucional</span>
            <input style={styles.input} value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="https://www.instagram.com/perfil" inputMode="url" />
          </label>

          <label style={styles.field}>
            <span style={{ color: "#f2f2f2", fontWeight: 800 }}>Vídeo de boas-vindas</span>
            <input style={{ ...styles.input, paddingTop: 10 }} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setVideo(file);
              setMessage(file ? validateWelcomeVideo(file) : null);
            }} />
            <span style={styles.note}>{current?.video_file_name ? `Atual: ${current.video_file_name}` : "Nenhum vídeo configurado."}</span>
          </label>
        </div>
      )}

      {message && <div role="status" style={{ ...styles.note, color: message.includes("sucesso") ? "#8ee5a1" : "#ffcf70" }}>{message}</div>}
      <div><button type="button" style={styles.button} disabled={loading || saving} onClick={() => void save()}>{saving ? "Salvando..." : "Salvar recepção"}</button></div>
    </section>
  );
}
