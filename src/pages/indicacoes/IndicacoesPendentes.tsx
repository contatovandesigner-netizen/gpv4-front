import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

type RoleRow = {
  role: string;
  status: string;
};

type IndicacaoPendente = {
  id: string;
  email: string;
  role_indicada: string;
  pasta_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type PastaRow = {
  id: string;
  codigo: string;
  titulo: string;
};

const ROLES_PERMITIDAS = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;
const ROLES_MULTIPLOS = ["ASSESSOR", "COLABORADOR", "APOIADOR"] as const;

const UI = {
  container: {
    maxWidth: 1180,
    margin: "0 auto",
    padding: "28px 24px 40px",
  } as const,
  pageShell: {
    display: "grid",
    gap: 20,
  } as const,
  heroCard: {
    background:
      "linear-gradient(180deg, rgba(5,24,20,0.92) 0%, rgba(4,18,15,0.94) 100%)",
    border: "1px solid rgba(211,160,40,0.16)",
    borderRadius: 28,
    padding: 24,
    boxShadow: "0 18px 48px rgba(0,0,0,0.28)",
  } as const,
  sectionCard: {
    background:
      "linear-gradient(180deg, rgba(5,24,20,0.86) 0%, rgba(4,18,15,0.9) 100%)",
    border: "1px solid rgba(211,160,40,0.14)",
    borderRadius: 24,
    padding: 22,
    boxShadow: "0 14px 34px rgba(0,0,0,0.20)",
  } as const,
  title: {
    margin: 0,
    fontSize: "clamp(2.1rem, 4vw, 3rem)",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.02em",
    color: "#d3a028",
  } as const,
  eyebrow: {
    color: "#d3a028",
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: "0.16em",
    textTransform: "uppercase" as const,
    opacity: 0.92,
  },
  subtitle: {
    margin: 0,
    color: "rgba(242,242,242,0.82)",
    fontSize: 16,
    lineHeight: 1.55,
    maxWidth: 820,
  } as const,
  statCard: {
    background: "rgba(4,18,15,0.52)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 18,
    padding: "14px 16px",
    minHeight: 84,
    display: "grid",
    alignContent: "space-between",
  } as const,
  statLabel: {
    color: "rgba(242,242,242,0.72)",
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
  } as const,
  statValue: {
    color: "#f2f2f2",
    fontSize: 26,
    fontWeight: 900,
    lineHeight: 1,
  } as const,
  infoBox: {
    padding: "14px 16px",
    border: "1px solid rgba(211,160,40,0.14)",
    borderRadius: 16,
    color: "rgba(242,242,242,0.80)",
    background: "rgba(4,18,15,0.48)",
    fontSize: 14,
    lineHeight: 1.6,
  } as const,
};

function renderResumoCard(label: string, value: string, helper?: string) {
  return (
    <div style={UI.statCard}>
      <div style={UI.statLabel}>{label}</div>
      <div style={UI.statValue}>{value}</div>
      {helper ? (
        <div style={{ color: "rgba(242,242,242,0.55)", fontSize: 12 }}>
          {helper}
        </div>
      ) : (
        <div />
      )}
    </div>
  );
}

function formatarDataHora(valor: string | null | undefined): string {
  if (!valor) return "—";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "—";
  return data.toLocaleString("pt-BR");
}

function getNaturezaCargo(role: string): string {
  return ROLES_MULTIPLOS.includes(role as (typeof ROLES_MULTIPLOS)[number])
    ? "Múltiplo"
    : "Único";
}

export default function IndicacoesPendentes() {
  const navigate = useNavigate();

  const [dados, setDados] = useState<IndicacaoPendente[]>([]);
  const [pastas, setPastas] = useState<PastaRow[]>([]);
  const [loadingBase, setLoadingBase] = useState(true);
  const [loadingTabela, setLoadingTabela] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [userRoles, setUserRoles] = useState<string[]>([]);

  async function carregarPendentes() {
    setLoadingTabela(true);
    setMsg(null);

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_indicacoes")
      .select("id,email,role_indicada,pasta_id,created_at,updated_at")
      .eq("status_indicacao", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      setMsg(error.message);
      setDados([]);
      setLoadingTabela(false);
      return;
    }

    setDados((data ?? []) as IndicacaoPendente[]);
    setLoadingTabela(false);
  }

  useEffect(() => {
    async function carregarBase() {
      setLoadingBase(true);
      setMsg(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          setMsg(userError.message);
          return;
        }

        if (!user) {
          setMsg("Usuário não autenticado.");
          return;
        }

        const [
          { data: rolesData, error: rolesError },
          { data: pastasData, error: pastasError },
        ] = await Promise.all([
          supabase
            .schema("gp")
            .from("role_assignments")
            .select("role,status")
            .eq("user_id", user.id)
            .eq("status", "ACTIVE"),
          supabase
            .schema("gp")
            .from("gp_pastas")
            .select("id,codigo,titulo")
            .order("titulo", { ascending: true }),
        ]);

        if (rolesError) {
          setMsg(rolesError.message);
          return;
        }

        if (pastasError) {
          setMsg(pastasError.message);
          return;
        }

        const rolesAtivas = ((rolesData ?? []) as RoleRow[]).map(
          (item) => item.role
        );

        setUserRoles(rolesAtivas);
        setPastas((pastasData ?? []) as PastaRow[]);
      } catch {
        setMsg("Erro ao carregar permissões e estrutura do módulo.");
      } finally {
        setLoadingBase(false);
      }
    }

    carregarBase();
  }, []);

  const possuiAcesso = useMemo(() => {
    return userRoles.some((role) =>
      ROLES_PERMITIDAS.includes(role as (typeof ROLES_PERMITIDAS)[number])
    );
  }, [userRoles]);

  useEffect(() => {
    if (loadingBase) return;

    if (!possuiAcesso) {
      setLoadingTabela(false);
      return;
    }

    carregarPendentes();
  }, [loadingBase, possuiAcesso]);

  const totalPendentes = useMemo(() => dados.length, [dados]);

  const mapaPastas = useMemo(() => {
    return new Map(pastas.map((pasta) => [pasta.id, pasta.titulo]));
  }, [pastas]);

  function getPastaTitulo(pastaId: string | null): string {
    if (!pastaId) return "Sem pasta";
    return mapaPastas.get(pastaId) ?? "Pasta não identificada";
  }

  return (
    <div style={UI.container}>
      <div style={UI.pageShell}>
        <section style={UI.heroCard}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 12 }}>
              <div style={UI.eyebrow}>Fluxo em aberto</div>
              <h1 style={UI.title}>Indicações Pendentes</h1>
              <p style={UI.subtitle}>
                Lista de pessoas indicadas que ainda não concluíram o primeiro
                acesso e a criação da senha.
              </p>
              <p
                style={{
                  margin: 0,
                  color: "rgba(242,242,242,0.72)",
                  fontSize: 14,
                  lineHeight: 1.7,
                  maxWidth: 900,
                }}
              >
                A indicação do superior já representa a autorização. O banco
                ativa automaticamente a função indicada quando a própria pessoa
                conclui o primeiro acesso com o mesmo e-mail.
              </p>
            </div>

            <button
              type="button"
              className="gp-btn"
              onClick={() => navigate("/indicacoes")}
            >
              Voltar
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              marginTop: 18,
            }}
          >
            {renderResumoCard(
              "Pendentes",
              String(totalPendentes),
              "aguardando primeiro acesso"
            )}
            {renderResumoCard("Ativação", "Automática", "após criar a senha")}
            {renderResumoCard(
              "Superiores",
              "SIM",
              "CIO / CIO_ADJ / COORD_GERAL"
            )}
            {renderResumoCard("Fluxo", "Rastreado", "autoria preservada")}
          </div>
        </section>

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 16 }}>
            <div style={UI.eyebrow}>Consulta operacional</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
              Pendências ativas
            </div>

            {loadingBase ? (
              <div style={UI.infoBox}>Carregando permissões do módulo...</div>
            ) : !possuiAcesso ? (
              <div style={UI.infoBox}>
                Você não possui permissão para acessar esta área.
              </div>
            ) : loadingTabela ? (
              <div style={UI.infoBox}>Carregando pendências...</div>
            ) : msg ? (
              <div style={UI.infoBox}>{msg}</div>
            ) : (
              <div
                style={{
                  border: "1px solid rgba(211,160,40,0.14)",
                  borderRadius: 16,
                  overflow: "hidden",
                  background: "rgba(4,18,15,0.40)",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ background: "rgba(255,255,255,0.02)" }}>
                      <th style={thStyle}>E-mail</th>
                      <th style={thStyle}>Cargo</th>
                      <th style={thStyle}>Pasta</th>
                      <th style={thStyle}>Natureza</th>
                      <th style={thStyle}>Registrado em</th>
                      <th style={thStyle}>Situação</th>
                    </tr>
                  </thead>

                  <tbody>
                    {dados.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            padding: "18px 16px",
                            color: "rgba(242,242,242,0.82)",
                          }}
                        >
                          Nenhuma indicação pendente encontrada.
                        </td>
                      </tr>
                    ) : (
                      dados.map((item) => (
                        <tr key={item.id}>
                          <td style={tdStyle}>{item.email}</td>
                          <td style={tdStyle}>{item.role_indicada}</td>
                          <td style={tdStyle}>{getPastaTitulo(item.pasta_id)}</td>
                          <td style={tdStyle}>
                            {getNaturezaCargo(item.role_indicada)}
                          </td>
                          <td style={tdStyle}>
                            {formatarDataHora(item.created_at ?? item.updated_at)}
                          </td>
                          <td style={tdStyle}>
                            Aguardando o indicado criar a senha
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {!loadingBase && possuiAcesso && !msg && (
              <div style={UI.infoBox}>
                Esta tela mostra somente registros com status{" "}
                <strong>pending</strong>. Depois que o indicado conclui o primeiro
                acesso, o banco altera para <strong>activated</strong> e o registro
                passa ao histórico de indicações aprovadas.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

const thStyle = {
  textAlign: "left" as const,
  padding: "14px 16px",
  borderBottom: "1px solid rgba(211,160,40,0.14)",
  color: "#d3a028",
};

const tdStyle = {
  padding: "14px 16px",
  borderBottom: "1px solid rgba(211,160,40,0.10)",
  color: "#f2f2f2",
};
