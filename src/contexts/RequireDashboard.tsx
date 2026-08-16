// src/contexts/RequireDashboard.tsx

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

const DASHBOARD_ALLOWED_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;

function normalizeRole(role: string): string {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export default function RequireDashboard() {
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
          background:
            "radial-gradient(circle at top, rgba(11,36,33,0.95) 0%, #071a18 55%, #051311 100%)",
        }}
      >
        <div
          style={{
            color: "#d3a028",
            fontSize: 18,
            fontWeight: 600,
          }}
        >
          Carregando sessão...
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

  const allowedRoles = DASHBOARD_ALLOWED_ROLES.map(normalizeRole);

  const isDashboardAllowed = allowedRoles.some((role) =>
    normalizedRoles.includes(role)
  );

  if (!isDashboardAllowed) {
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