// src/contexts/RequireAuth.tsx

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();

  /**
   * BLOQUEIO DE CARREGAMENTO
   * Enquanto o AuthContext ainda está validando a sessão,
   * não redireciona para /login para evitar falso logout no F5.
   */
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
            Validando acesso
          </div>

          <div
            style={{
              color: "rgba(211,160,40,0.88)",
              fontSize: 14,
            }}
          >
            Aguarde enquanto sua sessão institucional é verificada.
          </div>
        </div>
      </div>
    );
  }

  /**
   * BLOQUEIO REAL
   * Só redireciona para login depois que o carregamento terminou
   * e não existe sessão válida.
   */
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

  /**
   * ACESSO LIBERADO
   * Sessão válida confirmada.
   */
  return <Outlet />;
}
