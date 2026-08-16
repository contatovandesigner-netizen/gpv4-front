// src/contexts/RequireModule.tsx

import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { GpModule } from "../lib/rbacGuards";

type Props = {
  module: GpModule;
  children: ReactNode;
};

const DASHBOARD_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;

const AGENDA_ROLES = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "COORDENADOR DE COMUNICACAO",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
] as const;

const TERRITORIOS_ROLES = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",
  "COORD_TERRITORIO",
  "COORDENADOR DE TERRITORIO",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
] as const;

function normalizeRole(role: string): string {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function normalizeRoles(roles: string[]) {
  return roles.map(normalizeRole);
}

function hasAnyRole(
  userRoles: string[],
  allowedRoles: readonly string[]
): boolean {
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole);
  return normalizedAllowedRoles.some((role) => userRoles.includes(role));
}

export default function RequireModule({ module, children }: Props) {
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
            Validando módulo
          </div>

          <div
            style={{
              color: "rgba(211,160,40,0.88)",
              fontSize: 14,
            }}
          >
            Aguarde enquanto o acesso ao módulo solicitado é verificado.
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

  const userRoles = normalizeRoles(roles);

  const isDashboardAllowed = hasAnyRole(userRoles, DASHBOARD_ROLES);
  const isAgendaAllowed = hasAnyRole(userRoles, AGENDA_ROLES);
  const isTerritoriosAllowed = hasAnyRole(userRoles, TERRITORIOS_ROLES);

  const allowed =
    module === "DASHBOARD"
      ? isDashboardAllowed
      : module === "AGENDA" || module === "MATERIAIS"
        ? isAgendaAllowed
        : module === "TERRITORIOS"
          ? isTerritoriosAllowed
          : false;

  if (!allowed) {
    const fallback = isDashboardAllowed
      ? "/dashboard"
      : isAgendaAllowed
        ? "/agenda"
        : isTerritoriosAllowed
          ? "/territorios"
          : "/login";

    return (
      <Navigate
        to={fallback}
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

  return <>{children}</>;
}
