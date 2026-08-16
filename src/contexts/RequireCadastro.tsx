// src/contexts/RequireCadastro.tsx

import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

export default function RequireCadastro() {
  const { session, loading: authLoading } = useAuth();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    async function checkCadastro() {
      if (authLoading) return;

      try {
        // Usuário autenticado sempre passa.
        if (session) {
          if (active) setAllowed(true);
          return;
        }

        const email = localStorage.getItem("cadastro_email");

        if (!email) {
          if (active) setAllowed(false);
          return;
        }

        const { data, error } = await supabase.rpc("gp_is_cadastro_valido_v1", {
          p_email: email.trim().toLowerCase(),
        });

        if (!active) return;

        if (error || data !== true) {
          console.error("[RequireCadastro] Cadastro não validado:", error);
          localStorage.removeItem("cadastro_email");
          setAllowed(false);
          return;
        }

        setAllowed(true);
      } catch (err) {
        console.error("[RequireCadastro] Erro ao validar cadastro:", err);
        localStorage.removeItem("cadastro_email");
        if (active) setAllowed(false);
      }
    }

    void checkCadastro();

    return () => {
      active = false;
    };
  }, [session, authLoading]);

  if (authLoading || allowed === null) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background:
            "radial-gradient(circle at top, rgba(11,36,33,0.95) 0%, #071a18 55%, #051311 100%)",
        }}
      >
        <div
          style={{
            width: "min(420px, 100%)",
            borderRadius: 22,
            padding: "32px 24px",
            border: "1px solid rgba(205,160,40,0.25)",
            background: "rgba(6,18,17,0.72)",
            boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: "#d3a028",
              marginBottom: 12,
            }}
          >
            Validando cadastro
          </div>

          <div
            style={{
              color: "rgba(211,160,40,0.88)",
              fontSize: 14,
            }}
          >
            Aguarde enquanto seu acesso é verificado.
          </div>
        </div>
      </div>
    );
  }

  if (!allowed) {
    return <Navigate to="/acesso-agenda" replace />;
  }

  return <Outlet />;
}