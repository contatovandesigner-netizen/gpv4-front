// src/contexts/RequireModule.tsx
// Guard de rota por módulo — GPV4-FRONT (RBAC)
// Regra: default deny | baseado em roles ACTIVE (snapshot)

import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  loadRbacSnapshot,
  type RbacSnapshot,
} from "../lib/rbacLoader";
import {
  canAccessModule,
  type GpModule,
} from "../lib/rbacGuards";

type Props = {
  module: GpModule;
  children: React.ReactNode;
};

export default function RequireModule({ module, children }: Props) {
  const [snapshot, setSnapshot] = useState<RbacSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const snap = await loadRbacSnapshot();
        if (!mounted) return;

        setSnapshot(snap);
        const ok = canAccessModule(snap, module);
        setBlocked(!ok);
      } catch (err: any) {
        if (!mounted) return;
        setError(err?.message ?? "Erro ao carregar RBAC");
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [module]);

  if (loading) return null;

  if (error) {
    return (
      <div style={{ padding: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Erro</h1>
        <p style={{ marginTop: 12 }}>{error}</p>
      </div>
    );
  }

  if (blocked) {
    return <Navigate to="/dashboard" replace />;
  }

  // snapshot mantido em state por rastreabilidade/debug futuro
  void snapshot;

  return <>{children}</>;
}
