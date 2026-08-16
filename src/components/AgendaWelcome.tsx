import { useEffect, useState, type CSSProperties } from "react";

type AgendaWelcomeProps = {
  variant: "PUBLIC" | "INTERNAL";
  name?: string | null;
  role?: string | null;
  missionsAnchor?: string;
  videoUrl?: string | null;
  captionsUrl?: string | null;
  transcript?: string | null;
  instagramUrl?: string | null;
  defaultCollapsed?: boolean;
  viewerKey?: string | null;
};

const styles: Record<string, CSSProperties> = {
  card: {
    border: "1px solid rgba(211,160,40,0.28)",
    borderRadius: 20,
    padding: 20,
    background: "rgba(4,22,15,0.76)",
    display: "grid",
    gap: 16,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#d3a028",
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  title: { margin: "5px 0 0", color: "#f2f2f2", fontSize: 24, fontWeight: 900 },
  text: { margin: "8px 0 0", color: "rgba(242,242,242,0.76)", lineHeight: 1.55 },
  button: {
    border: "1px solid rgba(211,160,40,0.65)",
    borderRadius: 12,
    padding: "10px 14px",
    background: "transparent",
    color: "#f1bd35",
    fontWeight: 800,
    cursor: "pointer",
    textDecoration: "none",
  },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 },
  panel: {
    border: "1px solid rgba(211,160,40,0.18)",
    borderRadius: 16,
    padding: 16,
    background: "rgba(1,13,9,0.62)",
    display: "grid",
    gap: 12,
  },
  step: {
    display: "grid",
    gridTemplateColumns: "32px 1fr",
    gap: 10,
    alignItems: "start",
    color: "rgba(242,242,242,0.82)",
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 999,
    display: "grid",
    placeItems: "center",
    background: "rgba(211,160,40,0.18)",
    color: "#f1bd35",
    fontWeight: 900,
  },
  actions: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" },
  unavailable: {
    border: "1px solid rgba(242,242,242,0.16)",
    borderRadius: 12,
    padding: "10px 14px",
    color: "rgba(242,242,242,0.52)",
  },
  note: { color: "rgba(242,242,242,0.58)", fontSize: 13, lineHeight: 1.5 },
};

export default function AgendaWelcome({
  variant,
  name,
  role,
  missionsAnchor = "agenda-missoes",
  videoUrl,
  captionsUrl,
  transcript,
  instagramUrl,
  defaultCollapsed = false,
  viewerKey,
}: AgendaWelcomeProps) {
  const normalizedViewerKey = viewerKey?.trim().toLowerCase() || "anonymous";
  const storageKey = `gpv4_agenda_welcome_seen_global_${normalizedViewerKey}`;
  const [collapsed, setCollapsed] = useState(() => {
    if (defaultCollapsed) return true;
    try {
      return window.localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // A área continua funcional mesmo quando o navegador bloqueia armazenamento local.
    }
  }, [storageKey]);

  const isPublic = variant === "PUBLIC";
  const greeting = name?.trim() ? `Bem-vindo, ${name.trim()}` : "Você faz parte deste projeto";
  const rawRoleLabel = role?.trim() ? role.trim().replaceAll("_", " ") : "";
  const roleLabel = rawRoleLabel
    ? rawRoleLabel
        .toLocaleLowerCase("pt-BR")
        .replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("pt-BR"))
    : "integrante da equipe";

  return (
    <section aria-label="Boas-vindas da Agenda" style={styles.card}>
      <div style={styles.header}>
        <div style={{ maxWidth: 760 }}>
          <div style={styles.eyebrow}>{isPublic ? "Boas-vindas" : "Você faz parte"}</div>
          <h2 style={styles.title}>{isPublic ? greeting : "Bem-vindo ao time GPV4"}</h2>
          <p style={styles.text}>
            {isPublic
              ? "A Agenda reúne ações públicas, missões e eventos. Acompanhe os comandos, participe e registre somente as ações que você realmente realizou."
              : `Sua participação como ${roleLabel} é importante para o nosso trabalho. Aqui você encontra seus compromissos, materiais e próximas ações.`}
          </p>
        </div>
        <button type="button" style={styles.button} onClick={() => setCollapsed((value) => !value)}>
          {collapsed ? "Ver boas-vindas" : "Recolher"}
        </button>
      </div>

      {!collapsed && (
        <>
          <div style={styles.grid}>
            <div style={styles.panel}>
              <strong style={{ color: "#f2f2f2" }}>Vídeo de boas-vindas</strong>
              {videoUrl ? (
                <>
                  <video controls preload="metadata" style={{ width: "100%", borderRadius: 12 }}>
                    <source src={videoUrl} />
                    {captionsUrl && <track kind="captions" src={captionsUrl} srcLang="pt-BR" label="Português" default />}
                  </video>
                  {transcript && (
                    <details style={{ color: "rgba(242,242,242,0.76)" }}>
                      <summary style={{ cursor: "pointer", fontWeight: 800 }}>Ler transcrição</summary>
                      <p style={styles.text}>{transcript}</p>
                    </details>
                  )}
                </>
              ) : (
                <div style={styles.unavailable}>Estamos preparando este conteúdo para você.</div>
              )}
            </div>

            <div style={styles.panel}>
              <strong style={{ color: "#f2f2f2" }}>
                {isPublic ? "Como participar" : "Sua participação no dia a dia"}
              </strong>
              {[
                isPublic
                  ? "Acompanhe os novos comandos."
                  : "Veja seus compromissos e prepare-se para as próximas ações.",
                isPublic
                  ? "Abra materiais e participe das missões."
                  : "Leia os materiais e confirme quando estiver informado.",
                isPublic
                  ? "Registre cada ação real uma única vez."
                  : "Registre o que realizou para que sua contribuição seja reconhecida.",
              ].map((text, index) => (
                <div key={text} style={styles.step}>
                  <span style={styles.stepNumber}>{index + 1}</span>
                  <span>{text}</span>
                </div>
              ))}
              <div style={styles.note}>
                {isPublic
                  ? "Cada ação válida e única vale 1 ponto. Abrir esta área, assistir ao vídeo ou visitar o Instagram não gera pontuação."
                  : "Suas ações formam seu histórico de participação. Registre somente as atividades que você realmente realizou."}
              </div>
            </div>
          </div>

          <div style={styles.actions}>
            <a href={`#${missionsAnchor}`} style={styles.button}>
              {isPublic ? "Ver minhas missões" : "Ver minhas ações"}
            </a>
            {instagramUrl ? (
              <a href={instagramUrl} target="_blank" rel="noreferrer" style={styles.button}>
                Acompanhe nosso Instagram
              </a>
            ) : (
              <span aria-disabled="true" style={styles.unavailable}>Novidades em breve.</span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
