import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type ProfileStatus = "ACTIVE" | "PENDING" | "BLOCKED";

export default function Blocked() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string>("-");
  const [status, setStatus] = useState<ProfileStatus | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;

      if (!mounted) return;

      if (!session) {
        navigate("/login", { replace: true });
        return;
      }

      setEmail(session.user.email ?? "-");

      // CORRETO: schema gp + filtrar pelo user_id do logado
      const { data, error } = await supabase
        .schema("gp")
        .from("users_profile")
        .select("status")
        .eq("user_id", session.user.id)
        .single();

      const resolvedStatus: ProfileStatus =
        !error && data?.status ? (data.status as ProfileStatus) : "BLOCKED";

      setStatus(resolvedStatus);

      // ACTIVE não pode estar aqui
      if (resolvedStatus === "ACTIVE") {
        navigate("/dashboard", { replace: true });
        return;
      }

      setLoading(false);
    }

    load();
    return () => {
      mounted = false;
    };
  }, [navigate]);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  }

  if (loading) return null;

  const isPending = status === "PENDING";
  const title = isPending ? "Acesso pendente" : "Acesso bloqueado";
  const message = isPending
    ? "Sua conta está autenticada, porém aguarda liberação pela governança."
    : "Sua conta está autenticada, porém foi bloqueada pela governança.";

  return (
    <div style={{ padding: 24, maxWidth: 860 }}>
      <h1 style={{ marginBottom: 8 }}>{title}</h1>
      <p style={{ marginTop: 0, opacity: 0.9 }}>{message}</p>

      <div
        style={{
          marginTop: 18,
          padding: 16,
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 10,
          maxWidth: 520,
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: 6 }}>
          Usuário: {email}
        </div>
        <div>Status: {status}</div>
      </div>

      <p style={{ marginTop: 18, opacity: 0.9 }}>
        Se você acredita que isso é um erro, contate a coordenação responsável.
      </p>

      <button
        onClick={handleLogout}
        style={{
          marginTop: 22,
          padding: "10px 16px",
          borderRadius: 10,
          border: "1px solid rgba(255,255,255,0.2)",
          background: "transparent",
          cursor: "pointer",
        }}
      >
        Sair
      </button>
    </div>
  );
}
