// src/contexts/RequireAgendaManager.tsx

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

const AGENDA_MANAGER_ROLES = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "COORDENADOR DE COMUNICACAO",
] as const;

function normalizeRole(role: string): string {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

export default function RequireAgendaManager() {
  const { session, loading, roles } = useAuth();
  const location = useLocation();

  if (loading) {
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
            Validando gestão da agenda
          </div>

          <div
            style={{
              color: "rgba(211,160,40,0.88)",
              fontSize: 14,
            }}
          >
            Aguarde enquanto as permissões são verificadas.
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    );
  }

  const normalizedRoles = roles.map(normalizeRole);

  const isAgendaManager = AGENDA_MANAGER_ROLES.some((role) =>
    normalizedRoles.includes(normalizeRole(role))
  );

  if (!isAgendaManager) {
    return (
      <Navigate
        to="/agenda"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    );
  }

  return <Outlet />;
}