// src/pages/Register.tsx
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type TipoCadastro = "COLABORADOR" | "APOIADOR";
type ModalKind = "TERMS" | "PRIVACY" | null;

function normalizePhoneBR(input: string) {
  return input.replace(/\D/g, "").slice(0, 11);
}

function isSupabaseDuplicate(err: any) {
  const code = err?.code;
  const status = err?.status;
  const msg = String(err?.message || "").toLowerCase();

  return (
    code === "23505" ||
    status === 409 ||
    msg.includes("duplicate") ||
    msg.includes("unique") ||
    msg.includes("already exists") ||
    msg.includes("duplicate key")
  );
}

export default function Register() {
  const navigate = useNavigate();

  const [tipo, setTipo] = useState<TipoCadastro>("COLABORADOR");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [enderecoCompleto, setEnderecoCompleto] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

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

  const emailNorm = useMemo(() => email.trim().toLowerCase(), [email]);

  async function goAgenda(emailFinal: string) {
    await supabase.auth.signOut();

    localStorage.setItem("cadastro_email", emailFinal);
    localStorage.setItem("gp_force_public", "true");

    navigate("/agenda", { replace: true });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (submitting) return;

    setErro(null);
    setMensagem(null);

    const full_name = fullName.trim();
    const email_final = emailNorm;
    const phone_final = normalizePhoneBR(phone);
    const endereco_final = enderecoCompleto.trim();

    if (!full_name) {
      setErro("Informe o nome completo.");
      return;
    }

    if (!email_final || !email_final.includes("@")) {
      setErro("Informe um e-mail válido.");
      return;
    }

    if (!phone_final || phone_final.length < 10) {
      setErro("Informe um telefone válido (DDD + número).");
      return;
    }

    if (!endereco_final) {
      setErro("Informe o endereço completo.");
      return;
    }

    setSubmitting(true);

    try {
      // IMPORTANTE:
      // A policy pública cad_pub_insert_anon exige:
      // status = 'PENDING' e created_by_user_id IS NULL.
      // Por isso NÃO enviar created_by_user_id e NÃO enviar status ACTIVE.
      const payload = {
        tipo,
        full_name,
        email: email_final,
        phone: phone_final,
        endereco_completo: endereco_final,
        status: "PENDING",
      };

      const { error } = await supabase
        .schema("gp")
        .from("gp_colaboradores_apoiadores")
        .insert(payload);

      if (error) {
        if (isSupabaseDuplicate(error)) {
          setMensagem(
            "Este e-mail já está cadastrado. Use a opção “JÁ TEM CADASTRO APROVADO? ACESSE A AGENDA” para entrar com seu e-mail."
          );
          return;
        }

        console.error("Erro cadastro público:", error);
        setErro(`Falha ao concluir cadastro: ${error.message || "erro desconhecido"}`);
        return;
      }

      await goAgenda(email_final);
    } finally {
      setSubmitting(false);
    }
  }

  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    background: "#0b1f2a",
  };

  const cardStyle: React.CSSProperties = {
    width: "min(560px, 100%)",
    borderRadius: 18,
    padding: "42px 28px",
    border: "1px solid rgba(212, 175, 55, 0.35)",
    background: "rgba(0,0,0,0.35)",
    boxShadow: "0 18px 60px rgba(0,0,0,0.45)",
    textAlign: "center",
  };

  const titleStyle: React.CSSProperties = {
    fontSize: 38,
    fontWeight: 800,
    letterSpacing: 0.2,
    color: "#d4af37",
    lineHeight: 1.1,
  };

  const subtitleStyle: React.CSSProperties = {
    marginTop: 14,
    color: "rgba(212, 175, 55, 0.90)",
    fontSize: 14,
    lineHeight: 1.6,
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    textAlign: "left",
    marginBottom: 8,
    fontSize: 12,
    fontWeight: 800,
    color: "rgba(212, 175, 55, 0.85)",
    letterSpacing: 0.2,
  };

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    height: 52,
    borderRadius: 12,
    border: "1px solid rgba(212, 175, 55, 0.30)",
    background: "rgba(0,0,0,0.25)",
    color: "rgba(255,255,255,0.92)",
    padding: "0 14px",
    outline: "none",
    boxSizing: "border-box",
  };

  const formRowStyle: React.CSSProperties = {
    marginTop: 14,
  };

  const primaryButtonStyle: React.CSSProperties = {
    width: "100%",
    maxWidth: 340,
    height: 56,
    borderRadius: 10,
    border: "2px solid rgba(212, 175, 55, 0.85)",
    background: "transparent",
    color: "#d4af37",
    fontWeight: 800,
    letterSpacing: 1,
    cursor: submitting ? "not-allowed" : "pointer",
    opacity: submitting ? 0.7 : 1,
  };

  const secondaryTextStyle: React.CSSProperties = {
    marginTop: 18,
    fontSize: 12,
    color: "rgba(212, 175, 55, 0.75)",
    display: "flex",
    flexDirection: "column",
    gap: 8,
    alignItems: "center",
  };

  const footerStyle: React.CSSProperties = {
    marginTop: 22,
    fontSize: 11,
    color: "rgba(212, 175, 55, 0.65)",
    display: "flex",
    gap: 12,
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
  };

  const messageBoxStyle: React.CSSProperties = {
    marginTop: 16,
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid rgba(212, 175, 55, 0.28)",
    background: "rgba(212, 175, 55, 0.08)",
    color: "#f4d56b",
    fontSize: 13,
    lineHeight: 1.5,
    textAlign: "left",
  };

  const errorBoxStyle: React.CSSProperties = {
    marginTop: 16,
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid rgba(255, 92, 92, 0.35)",
    background: "rgba(255, 92, 92, 0.10)",
    color: "#ffb3b3",
    fontSize: 13,
    lineHeight: 1.5,
    textAlign: "left",
  };

  return (
    <div style={pageStyle}>
      <div style={cardStyle}>
        <div style={{ marginBottom: 26 }}>
          <div style={titleStyle}>Cadastro Público</div>
          <div style={subtitleStyle}>
            Preencha sua ficha para acessar a Agenda e os materiais públicos.
            <br />
            Cadastro disponível para colaborador e apoiador.
          </div>
        </div>

        <form onSubmit={onSubmit}>
          <div style={formRowStyle}>
            <label style={labelStyle}>Tipo</label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoCadastro)}
              style={fieldStyle}
            >
              <option value="COLABORADOR">Colaborador</option>
              <option value="APOIADOR">Apoiador</option>
            </select>
          </div>

          <div style={formRowStyle}>
            <label style={labelStyle}>Nome completo</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Seu nome completo"
              autoComplete="name"
              style={fieldStyle}
            />
          </div>

          <div style={formRowStyle}>
            <label style={labelStyle}>E-mail (chave)</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seuemail@dominio.com"
              autoComplete="email"
              style={fieldStyle}
            />
          </div>

          <div style={formRowStyle}>
            <label style={labelStyle}>Telefone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(61) 9xxxx-xxxx"
              autoComplete="tel"
              style={fieldStyle}
            />
          </div>

          <div style={formRowStyle}>
            <label style={labelStyle}>Endereço completo</label>
            <input
              value={enderecoCompleto}
              onChange={(e) => setEnderecoCompleto(e.target.value)}
              placeholder="Rua, número, complemento, bairro..."
              autoComplete="street-address"
              style={fieldStyle}
            />
          </div>

          {mensagem && <div style={messageBoxStyle}>{mensagem}</div>}
          {erro && <div style={errorBoxStyle}>{erro}</div>}

          <div style={{ marginTop: 22, display: "flex", justifyContent: "center" }}>
            <button type="submit" disabled={submitting} style={primaryButtonStyle}>
              {submitting ? "ENVIANDO..." : "CONCLUIR CADASTRO"}
            </button>
          </div>
        </form>

        <div style={secondaryTextStyle}>
          <span
            onClick={() => navigate("/acesso-agenda")}
            style={{ cursor: "pointer", fontWeight: 800, color: "#d4af37" }}
          >
            JÁ TEM CADASTRO APROVADO? ACESSE A AGENDA
          </span>

          <span
            onClick={() => navigate("/login")}
            style={{ cursor: "pointer", fontWeight: 800, color: "#d4af37" }}
          >
            JÁ FOI INDICADO? FAÇA SEU PRIMEIRO ACESSO
          </span>
        </div>

        <div style={footerStyle}>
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
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <div style={{ fontWeight: 900, color: "#d4af37" }}>{modalTitle}</div>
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
