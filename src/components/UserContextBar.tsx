import { useAuth } from "../contexts/AuthContext";

const DASHBOARD_ROLES = ["CIO", "CIO_ADJ", "COORD_GERAL"];

function normalizeRole(role: string): string {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function getCargoLabel(roles: string[]): string {
  const normalizedRoles = roles.map(normalizeRole).filter(Boolean);

  if (normalizedRoles.length === 0) {
    return "ASSESSOR / COLABORADOR / APOIADOR";
  }

  return normalizedRoles.join(" • ");
}

function getAccessLabel(roles: string[]): string {
  const normalizedRoles = roles.map(normalizeRole).filter(Boolean);
  const hasActiveRole = normalizedRoles.length > 0;

  if (!hasActiveRole) {
    return "Acesso Público (Colaborador/Apoiador)";
  }

  const hasDashboardAccess = normalizedRoles.some((role) =>
    DASHBOARD_ROLES.includes(role)
  );

  if (hasDashboardAccess) {
    return "Acesso Estratégico";
  }

  return "Acesso Restrito (Estrutura)";
}

export default function UserContextBar() {
  const { user, roles, loading } = useAuth();

  const email = user?.email ?? "Usuário não identificado";
  const cargo = loading ? "Validando acesso..." : getCargoLabel(roles);
  const acesso = loading ? "Carregando permissões" : getAccessLabel(roles);

  return (
    <div
      style={{
        marginTop: 14,
        marginBottom: 18,
        padding: "12px 14px",
        borderRadius: 14,
        border: "1px solid rgba(211,160,40,0.18)",
        background: "rgba(4,18,15,0.50)",
        color: "rgba(242,242,242,0.86)",
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 12,
        fontSize: 13,
      }}
    >
      <div>
        <strong>Usuário:</strong> {email}
      </div>
      <div>
        <strong>Cargo:</strong> {cargo}
      </div>
      <div>
        <strong>Acesso:</strong> {acesso}
      </div>
    </div>
  );
}
