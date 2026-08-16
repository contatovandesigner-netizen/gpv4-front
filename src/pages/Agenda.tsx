// src/pages/Agenda.tsx

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

import AgendaPublica from "./AgendaPublica";
import AgendaAdmin from "./AgendaAdmin";

type RoleRow = {
  role: string;
  status: string;
};

const INTERNAL_ROLES = [
  "CIO",
  "CIO_ADJ",
  "COORD_GERAL",

  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",

  "COORDENADOR DE COMUNICACAO",
  "COORDENADOR DE AGENDA E EVENTOS",
  "COORDENADOR DE MIDIAS DIGITAIS",
  "COORDENADOR DE MATERIAIS DIGITAIS",
  "COORDENADOR DE TERRITORIO",
  "COORDENADOR DE CADASTROS",
  "COORDENADOR DE MOBILIZACAO",
  "COORDENADOR DE LOGISTICA",
  "COORDENADOR DE OPERACOES DE CAMPO",
  "COORDENADOR JURIDICO",
  "COORDENADOR CONTABIL FINANCEIRO",
  "COORDENADOR DE AUDITORIA E CONTROLE",

  "COORD TERRITORIO",
  "COORD_TERRITORIO",
] as const;

function normalizeRole(role: string) {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function hasAnyRole(userRoles: string[], allowed: readonly string[]) {
  const normalizedAllowed = new Set(allowed.map((role) => normalizeRole(role)));

  return userRoles
    .map((role) => normalizeRole(role))
    .some((role) => normalizedAllowed.has(role));
}

export default function Agenda() {
  const [searchParams] = useSearchParams();
  const agendaIdFromUrl = searchParams.get("agenda_id");

  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<string[]>([]);
  const [isPublicMode, setIsPublicMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shouldUseInternalAgenda = useMemo(() => {
    if (isPublicMode) return false;
    return hasAnyRole(roles, INTERNAL_ROLES);
  }, [roles, isPublicMode]);

  useEffect(() => {
    let mounted = true;

    async function bootstrapAgenda() {
      setLoading(true);
      setError(null);

      try {
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (!mounted) return;

        if (sessionError) {
          setIsPublicMode(true);
          setRoles([]);
          setLoading(false);
          return;
        }

        const session = sessionData.session;

        if (!session?.user?.id) {
          setIsPublicMode(true);
          setRoles([]);
          setLoading(false);
          return;
        }

        const { data: rolesData, error: rolesError } = await supabase
          .schema("gp")
          .from("role_assignments")
          .select("role,status")
          .eq("user_id", session.user.id)
          .eq("status", "ACTIVE");

        if (!mounted) return;

        if (rolesError) {
          setError(`Erro ao carregar roles: ${rolesError.message}`);
          setRoles([]);
          setIsPublicMode(false);
          setLoading(false);
          return;
        }

        const normalizedRoles = ((rolesData as RoleRow[]) ?? [])
          .filter((row) => row.status === "ACTIVE")
          .map((row) => normalizeRole(row.role));

        setRoles(normalizedRoles);

        // Regra oficial:
        // sem sessão = público;
        // com sessão, mas sem role ativa = público autenticado/sem acesso interno;
        // com role ativa reconhecida = Agenda interna renderizada pelo AgendaAdmin.
        setIsPublicMode(normalizedRoles.length === 0);

        setLoading(false);
      } catch (err: unknown) {
        if (!mounted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Falha inesperada ao inicializar Agenda."
        );
        setLoading(false);
      }
    }

    bootstrapAgenda();

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#04120f",
          color: "#f2f2f2",
          padding: 24,
        }}
      >
        <div style={{ display: "grid", gap: 14, textAlign: "center" }}>
          <div
            style={{
              fontSize: 14,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#d3a028",
              fontWeight: 900,
            }}
          >
            Agenda GPV4
          </div>

          <div style={{ fontSize: 28, fontWeight: 900 }}>
            Inicializando Agenda...
          </div>

          <div style={{ color: "rgba(242,242,242,0.70)", lineHeight: 1.6 }}>
            Validando sessão, permissões e contexto operacional.
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#04120f",
          color: "#f2f2f2",
          padding: 24,
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 720,
            borderRadius: 24,
            border: "1px solid rgba(255,107,107,0.22)",
            background: "rgba(120,24,24,0.18)",
            padding: 24,
            display: "grid",
            gap: 14,
          }}
        >
          <div style={{ color: "#ffb0b0", fontWeight: 900, fontSize: 22 }}>
            Falha ao carregar Agenda
          </div>

          <div style={{ color: "#ffd4d4", lineHeight: 1.7 }}>{error}</div>
        </div>
      </main>
    );
  }

  if (shouldUseInternalAgenda) {
    return <AgendaAdmin focusAgendaId={agendaIdFromUrl} />;
  }

  return <AgendaPublica focusAgendaId={agendaIdFromUrl} />;
}
