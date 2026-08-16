import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

type ModalKind = "TERMS" | "PRIVACY" | null;

export default function Capa() {
  const navigate = useNavigate();
  const [modal, setModal] = useState<ModalKind>(null);

  const modalTitle = useMemo(() => {
    if (modal === "TERMS") return "Termos de Uso";
    if (modal === "PRIVACY") return "Política de Privacidade";
    return "";
  }, [modal]);

  const modalBody = useMemo(() => {
    if (modal === "TERMS") {
      return (
        <>
          <p>Este documento é exibido apenas para leitura. Não interfere no cadastro.</p>
          <p>
            Conteúdo oficial: inserir conforme documento institucional do projeto
            (versão final).
          </p>
        </>
      );
    }

    if (modal === "PRIVACY") {
      return (
        <>
          <p>Este documento é exibido apenas para leitura. Não interfere no cadastro.</p>
          <p>
            Conteúdo oficial: inserir conforme documento institucional do projeto
            (versão final).
          </p>
        </>
      );
    }

    return null;
  }, [modal]);

  const cardStyle: React.CSSProperties = {
    width: "100%",
    borderRadius: 14,
    border: "1px solid rgba(212, 175, 55, 0.28)",
    background: "rgba(255,255,255,0.02)",
    padding: "18px 16px",
    textAlign: "left",
  };

  const actionButtonStyle: React.CSSProperties = {
    width: "100%",
    height: 52,
    borderRadius: 10,
    border: "2px solid rgba(212, 175, 55, 0.85)",
    background: "transparent",
    color: "#d4af37",
    fontWeight: 800,
    letterSpacing: 0.8,
    cursor: "pointer",
  };

  const helperTextStyle: React.CSSProperties = {
    marginTop: 10,
    fontSize: 12,
    color: "rgba(212, 175, 55, 0.74)",
    lineHeight: 1.5,
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#0b1f2a",
      }}
    >
      <div
        style={{
          width: "min(680px, 100%)",
          borderRadius: 18,
          padding: "42px 28px",
          border: "1px solid rgba(212, 175, 55, 0.35)",
          background: "rgba(0,0,0,0.35)",
          boxShadow: "0 18px 60px rgba(0,0,0,0.45)",
          textAlign: "center",
        }}
      >
        <div style={{ marginBottom: 28 }}>
          <div
            style={{
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: 0.2,
              color: "#d4af37",
              lineHeight: 1.1,
            }}
          >
            Gestão Política
          </div>

          <div
            style={{
              marginTop: 14,
              color: "rgba(212, 175, 55, 0.9)",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            Plataforma oficial de organização, cadastro e gestão.
            <br />
            Escolha abaixo como deseja entrar.
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gap: 14,
          }}
        >
          <div style={cardStyle}>
            <button
              type="button"
              onClick={() => navigate("/register")}
              style={actionButtonStyle}
            >
              FAZER CADASTRO
            </button>

            <div style={helperTextStyle}>
              Para novo colaborador ou apoiador.
            </div>
          </div>

          <div style={cardStyle}>
            <button
              type="button"
              onClick={() => navigate("/login")}
              style={actionButtonStyle}
            >
              LOGIN INSTITUCIONAL
            </button>

            <div style={helperTextStyle}>
              Para CIO, CIO_ADJ, Coordenação e usuários internos que já possuem senha.
            </div>
          </div>

          <div style={cardStyle}>
            <button
              type="button"
              onClick={() => navigate("/primeiro-acesso")}
              style={actionButtonStyle}
            >
              PRIMEIRO ACESSO
            </button>

            <div style={helperTextStyle}>
              Apenas para usuários indicados que ainda vão definir a senha inicial.
            </div>
          </div>

          <div style={cardStyle}>
            <button
              type="button"
              onClick={() => navigate("/acesso-agenda")}
              style={actionButtonStyle}
            >
              ACESSO PÚBLICO — COLABORADOR E APOIADOR
            </button>

            <div style={helperTextStyle}>
              Para colaborador ou apoiador com cadastro aprovado acessar a Agenda.
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 24,
            fontSize: 11,
            color: "rgba(212, 175, 55, 0.65)",
            display: "flex",
            gap: 12,
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <span style={{ cursor: "pointer" }} onClick={() => setModal("TERMS")}>
            Termos de Uso
          </span>
          <span style={{ opacity: 0.5 }}>|</span>
          <span style={{ cursor: "pointer" }} onClick={() => setModal("PRIVACY")}>
            Política de Privacidade
          </span>
        </div>
      </div>

      {modal && (
        <div
          onClick={() => setModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(720px, 100%)",
              borderRadius: 14,
              border: "1px solid rgba(212, 175, 55, 0.35)",
              background: "#0b1f2a",
              color: "rgba(255,255,255,0.92)",
              padding: 18,
              boxShadow: "0 18px 60px rgba(0,0,0,0.55)",
              textAlign: "left",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ fontWeight: 900, color: "#d4af37" }}>
                {modalTitle}
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={{
                  borderRadius: 10,
                  border: "1px solid rgba(212,175,55,0.45)",
                  background: "transparent",
                  color: "#d4af37",
                  padding: "6px 10px",
                  cursor: "pointer",
                  fontWeight: 800,
                }}
              >
                Fechar
              </button>
            </div>

            <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.6 }}>
              {modalBody}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
