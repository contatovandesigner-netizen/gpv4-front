// src/pages/Territorios.tsx

import { useEffect, useState, type CSSProperties } from "react";
import { Routes, Route, Navigate, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

import Cidade from "./territorios/cidade/Cidade";
import Bairros from "./territorios/cidade/bairro/Bairros";
import Condominios from "./territorios/cidade/condominio/Condominios";
import AreasRurais from "./territorios/cidade/area-rural/AreasRurais";

/* ======================================================
   TIPOS
====================================================== */

type CidadeRow = {
  id: string;
  nome: string;
  status?: string | null;
};

type SetorRow = {
  id: string;
  nome: string;
  status?: string | null;
  regiao_id: string;
};

/* ======================================================
   LAYOUT PADRÃO
====================================================== */

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  card: {
    width: "min(560px, 100%)",
    borderRadius: 18,
    padding: "42px 28px",
    border: "1px solid rgba(212, 175, 55, 0.35)",
    background: "rgba(0,0,0,0.35)",
    boxShadow: "0 18px 60px rgba(0,0,0,0.45)",
    textAlign: "center",
  },

  titleWrap: {
    marginBottom: 26,
  },

  title: {
    fontSize: 38,
    fontWeight: 800,
    letterSpacing: 0.2,
    color: "#d4af37",
    lineHeight: 1.1,
    margin: 0,
  },

  subtitle: {
    marginTop: 14,
    color: "rgba(212, 175, 55, 0.9)",
    fontSize: 14,
    lineHeight: 1.6,
  },

  actions: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    textAlign: "left",
    marginTop: 8,
  },

  mainButton: {
    width: "100%",
    minHeight: 56,
    borderRadius: 10,
    border: "2px solid rgba(212, 175, 55, 0.85)",
    background: "transparent",
    color: "#d4af37",
    fontWeight: 800,
    letterSpacing: 0.4,
    cursor: "pointer",
    padding: "12px 16px",
    fontSize: 16,
  },

  backRow: {
    marginTop: 20,
    display: "flex",
    justifyContent: "center",
  },

  backButton: {
    minWidth: 120,
    height: 46,
    borderRadius: 10,
    border: "1px solid rgba(212, 175, 55, 0.6)",
    background: "rgba(0,0,0,0.25)",
    color: "#d4af37",
    fontWeight: 700,
    cursor: "pointer",
    padding: "0 18px",
  },

  statusText: {
    margin: 0,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 1.5,
    color: "rgba(255,255,255,0.92)",
  },

  errorText: {
    margin: 0,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 1.5,
    color: "#ff8f8f",
  },
};

function PageShell({
  title,
  subtitle,
  backTo,
  children,
}: {
  title: string;
  subtitle?: string;
  backTo: string | number;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.titleWrap}>
          <h1 style={styles.title}>{title}</h1>
          {subtitle ? <div style={styles.subtitle}>{subtitle}</div> : null}
        </div>

        <div style={styles.actions}>{children}</div>

        <div style={styles.backRow}>
          <button
            style={styles.backButton}
            type="button"
            onClick={() =>
              typeof backTo === "number" ? navigate(backTo) : navigate(backTo)
            }
          >
            Voltar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ======================================================
   CIDADES
====================================================== */

function TerritoriosIndex() {
  const navigate = useNavigate();
  const [cidades, setCidades] = useState<CidadeRow[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setErro(null);

      const { data, error } = await supabase
        .schema("gp")
        .from("gp_cidades")
        .select("id,nome,status")
        .eq("status", "ACTIVE")
        .order("nome", { ascending: true });

      if (error) {
        setErro(error.message);
        setCidades([]);
        setLoading(false);
        return;
      }

      const rows = (data as CidadeRow[]) ?? [];

      if (rows.length === 1) {
        navigate(`/territorios/cidade/${rows[0].id}`, { replace: true });
        return;
      }

      setCidades(rows);
      setLoading(false);
    }

    void load();
  }, [navigate]);

  return (
    <PageShell
      title="Territórios"
      subtitle="Entrada operacional direta por cidade."
      backTo="/dashboard"
    >
      {loading && <p style={styles.statusText}>Carregando...</p>}
      {erro && <p style={styles.errorText}>{erro}</p>}

      {!loading && !erro && cidades.length === 0 && (
        <p style={styles.statusText}>Nenhuma cidade operacional encontrada.</p>
      )}

      {!loading &&
        !erro &&
        cidades.map((cidade) => (
          <button
            key={cidade.id}
            style={styles.mainButton}
            type="button"
            onClick={() => navigate(`/territorios/cidade/${cidade.id}`)}
          >
            {cidade.nome}
          </button>
        ))}
    </PageShell>
  );
}

/* ======================================================
   SETORES
   (preservado no código, mas sem uso no front por enquanto)
====================================================== */

function SetoresDaRegiao() {
  const navigate = useNavigate();
  const { regiaoId } = useParams<{ regiaoId: string }>();
  const [setores, setSetores] = useState<SetorRow[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setErro(null);

      const { data, error } = await supabase
        .schema("gp")
        .from("gp_setores")
        .select("id,nome,status,regiao_id")
        .eq("status", "ACTIVE")
        .eq("regiao_id", regiaoId);

      if (error) {
        setErro(error.message);
        setSetores([]);
      } else {
        setSetores((data as SetorRow[]) ?? []);
      }

      setLoading(false);
    }

    void load();
  }, [regiaoId]);

  return (
    <PageShell
      title="Setores"
      subtitle="Camada institucional preservada no projeto."
      backTo={-1}
    >
      {loading && <p style={styles.statusText}>Carregando...</p>}
      {erro && <p style={styles.errorText}>{erro}</p>}

      {!loading && !erro && setores.length === 0 && (
        <p style={styles.statusText}>Nenhum setor encontrado.</p>
      )}

      {!loading &&
        !erro &&
        setores.map((s) => (
          <button
            key={s.id}
            style={styles.mainButton}
            type="button"
            onClick={() => navigate(`/territorios/regiao/${regiaoId}/setor/${s.id}`)}
          >
            {s.nome}
          </button>
        ))}
    </PageShell>
  );
}

/* ======================================================
   REDIRECIONAMENTO OFICIAL PARA O WRITER ÚNICO
====================================================== */

function RedirectCadastroEleitor({ origem }: { origem: "bairro" | "condominio" | "area_rural" }) {
  const { cidadeId } = useParams<{ cidadeId: string }>();

  if (!cidadeId) {
    return <Navigate to="/territorios" replace />;
  }

  return (
    <Navigate
      to={`/eleitores/novo?cidade_id=${cidadeId}&origem=${origem}`}
      replace
    />
  );
}

/* ======================================================
   ROTEAMENTO
====================================================== */

export default function Territorios() {
  return (
    <Routes>
      <Route path="/" element={<TerritoriosIndex />} />
      <Route path="regiao/:regiaoId" element={<SetoresDaRegiao />} />

      <Route path="cidade/:cidadeId" element={<Cidade />} />

      <Route path="cidade/:cidadeId/bairros" element={<Bairros />} />
      <Route path="cidade/:cidadeId/condominios" element={<Condominios />} />
      <Route path="cidade/:cidadeId/areas-rurais" element={<AreasRurais />} />

      <Route
        path="cidade/:cidadeId/bairros/eleitor/novo"
        element={<RedirectCadastroEleitor origem="bairro" />}
      />
      <Route
        path="cidade/:cidadeId/condominios/eleitor/novo"
        element={<RedirectCadastroEleitor origem="condominio" />}
      />
      <Route
        path="cidade/:cidadeId/areas-rurais/eleitor/novo"
        element={<RedirectCadastroEleitor origem="area_rural" />}
      />

      <Route path="*" element={<Navigate to="/territorios" replace />} />
    </Routes>
  );
}
