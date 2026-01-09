// src/pages/Dashboard.tsx
import { useEffect, useState } from "react";
import { loadRbacSnapshot, type RbacSnapshot } from "../lib/rbacLoader";
import { canAccessModule, isAdmin } from "../lib/rbacGuards";
import { supabase } from "../lib/supabase";

export default function Dashboard() {
  const [rbac, setRbac] = useState<RbacSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const snapshot = await loadRbacSnapshot();
        if (mounted) setRbac(snapshot);
      } catch (err: any) {
        if (mounted) setError(err?.message ?? "Erro ao carregar RBAC");
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  if (loading) {
    return <div style={{ padding: 24 }}>Carregando RBAC…</div>;
  }

  if (error) {
    return (
      <div style={{ padding: 24, color: "red" }}>
        Erro: {error}
      </div>
    );
  }

  if (!rbac) {
    return <div style={{ padding: 24 }}>RBAC indisponível</div>;
  }

  const modules = [
    "DASHBOARD",
    "AGENDA",
    "MATERIAIS",
    "USUARIOS",
    "TERRITORIOS",
    "METAS",
    "METRICAS",
    "JURIDICO",
    "LOGS",
  ] as const;

  return (
    <div style={{ padding: 24 }}>
      <h1>Dashboard OK</h1>

      <p>
        <strong>Usuário:</strong>{" "}
        {rbac.profile?.full_name ?? rbac.userId}
      </p>

      <p>
        <strong>Admin:</strong>{" "}
        {isAdmin(rbac) ? "SIM" : "NÃO"}
      </p>

      <p>
        <strong>Roles ativas:</strong>{" "}
        {rbac.roles.length > 0 ? rbac.roles.join(", ") : "nenhuma"}
      </p>

      <h3>Módulos</h3>
      <ul>
        {modules.map((m) => (
          <li key={m}>
            {m}:{" "}
            {canAccessModule(rbac, m) ? "LIBERADO" : "BLOQUEADO"}
          </li>
        ))}
      </ul>

      <button onClick={handleLogout}>Sair</button>
    </div>
  );
}
