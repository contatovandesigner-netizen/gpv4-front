// src/pages/AcessoAgenda.tsx

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function AcessoAgenda() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleAcesso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setLoading(true);
      setErro(null);

      const emailNormalizado = email.trim().toLowerCase();

      if (!emailNormalizado || !emailNormalizado.includes("@")) {
        setErro("Informe um e-mail válido.");
        return;
      }

      // 🔴 PASSO CRÍTICO: derruba qualquer sessão ativa (CIO incluso)
      await supabase.auth.signOut();

      const { data, error } = await supabase.rpc("gp_is_cadastro_valido_v1", {
        p_email: emailNormalizado,
      });

      if (error || data !== true) {
        setErro("Cadastro não encontrado ou não aprovado.");
        return;
      }

      // 🔴 FORÇA MODO PÚBLICO
      localStorage.setItem("cadastro_email", emailNormalizado);
      localStorage.setItem("gp_force_public", "true");

      navigate("/agenda", { replace: true });
    } catch (err) {
      console.error("[AcessoAgenda] erro:", err);
      setErro("Erro ao acessar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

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
          width: "min(560px, 100%)",
          borderRadius: 18,
          padding: "42px 28px",
          border: "1px solid rgba(212, 175, 55, 0.35)",
          background: "rgba(0,0,0,0.35)",
          boxShadow: "0 18px 60px rgba(0,0,0,0.45)",
          textAlign: "center",
        }}
      >
        <div style={{ marginBottom: 26 }}>
          <div
            style={{
              fontSize: 38,
              fontWeight: 800,
              color: "#d4af37",
            }}
          >
            Acesso à Agenda
          </div>

          <div
            style={{
              marginTop: 14,
              color: "rgba(212, 175, 55, 0.9)",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            Informe seu e-mail cadastrado para acessar a agenda pública.
          </div>
        </div>

        <form
          onSubmit={handleAcesso}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            textAlign: "left",
          }}
        >
          <div>
            <label style={{ color: "#d4af37", fontWeight: 700 }}>
              E-mail
            </label>

            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="Seu e-mail"
              style={{
                width: "100%",
                height: 50,
                borderRadius: 10,
                border: "1px solid rgba(212, 175, 55, 0.28)",
                background: "rgba(0,0,0,0.18)",
                color: "#fff",
                padding: "0 14px",
              }}
            />
          </div>

          {erro && (
            <div style={{ color: "#ffb3b3", fontSize: 13 }}>
              {erro}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              height: 56,
              borderRadius: 10,
              border: "2px solid rgba(212, 175, 55, 0.85)",
              background: "transparent",
              color: "#d4af37",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {loading ? "VALIDANDO..." : "ACESSAR AGENDA"}
          </button>
        </form>

        <div style={{ marginTop: 18 }}>
          <span
            onClick={() => navigate("/register")}
            style={{ cursor: "pointer", color: "#d4af37", fontWeight: 800 }}
          >
            NÃO TEM CADASTRO? CADASTRAR
          </span>
        </div>
      </div>
    </div>
  );
}