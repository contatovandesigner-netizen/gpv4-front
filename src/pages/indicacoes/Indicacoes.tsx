
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

type RoleRow = {
  role: string;
  status: string;
};

const ROLES_PERMITIDAS = ["CIO", "CIO_ADJ", "COORD_GERAL"] as const;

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
  softCard: {
    background: "rgba(4, 18, 15, 0.56)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 20,
    padding: 18,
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
  badgeBase: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.03em",
    border: "1px solid transparent",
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

function getInfoBadgeStyle() {
  return {
    ...UI.badgeBase,
    color: "#9be7bf",
    background: "rgba(42, 136, 84, 0.16)",
    borderColor: "rgba(91, 191, 130, 0.22)",
  };
}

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

export default function Indicacoes() {
  const navigate = useNavigate();

  const [loadingBase, setLoadingBase] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [userRoles, setUserRoles] = useState<string[]>([]);

  useEffect(() => {
    async function carregarPermissoes() {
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

        const { data, error } = await supabase
          .schema("gp")
          .from("role_assignments")
          .select("role,status")
          .eq("user_id", user.id)
          .eq("status", "ACTIVE");

        if (error) {
          setMsg(error.message);
          return;
        }

        const rolesAtivas = ((data ?? []) as RoleRow[]).map(
          (item: RoleRow) => item.role
        );

        setUserRoles(rolesAtivas);
      } catch {
        setMsg("Erro ao carregar permissões do módulo.");
      } finally {
        setLoadingBase(false);
      }
    }

    carregarPermissoes();
  }, []);

  const possuiAcesso = useMemo(() => {
    return userRoles.some((role) =>
      ROLES_PERMITIDAS.includes(role as (typeof ROLES_PERMITIDAS)[number])
    );
  }, [userRoles]);

  return (
    <div style={UI.container}>
      <div style={UI.pageShell}>
        <section style={UI.heroCard}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 18,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 12 }}>
              <div style={UI.eyebrow}>Gestão de estrutura</div>
              <h1 style={UI.title}>Módulo de Indicações</h1>
              <p style={UI.subtitle}>
                Painel administrativo para gestão de indicações da estrutura.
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
                Regra vigente: CIO, CIO_ADJ e COORD_GERAL podem indicar e substituir
                qualquer cargo. Coordenações e cargos estratégicos operam com ocupação
                única. Assessores, colaboradores e apoiadores podem ser indicados em
                quantidade livre conforme necessidade operacional.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <button className="gp-btn" onClick={() => navigate("/dashboard")}>
                Voltar
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              marginTop: 18,
            }}
          >
            {renderResumoCard("Fluxo", "ATIVO", "módulo operacional")}
            {renderResumoCard("Cargos únicos", "SIM", "troca controlada")}
            {renderResumoCard("Cargos múltiplos", "SIM", "livres conforme operação")}
            {renderResumoCard("Origem", "Estrutura", "governança oficial")}
          </div>
        </section>

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 14 }}>
            <div style={UI.eyebrow}>Ações operacionais</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
              Ações rápidas
            </div>

            {loadingBase ? (
              <div style={UI.infoBox}>Carregando permissões do módulo...</div>
            ) : !possuiAcesso ? (
              <div style={UI.infoBox}>
                Você não possui permissão para acessar este módulo.
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: 14,
                  }}
                >
                  <div style={UI.softCard}>
                    <div style={{ display: "grid", gap: 12 }}>
                      <div style={{ display: "grid", gap: 6 }}>
                        <div
                          style={{
                            fontWeight: 900,
                            color: "#f2f2f2",
                            fontSize: 20,
                          }}
                        >
                          Nova indicação
                        </div>
                        <div
                          style={{
                            color: "rgba(242,242,242,0.70)",
                            lineHeight: 1.6,
                          }}
                        >
                          Registrar nova entrada ou substituição de cargo dentro da
                          estrutura.
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <span style={getInfoBadgeStyle()}>Ação liberada</span>
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          className="gp-btn"
                          onClick={() => navigate("/indicacoes/nova")}
                        >
                          Nova Indicação
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={UI.softCard}>
                    <div style={{ display: "grid", gap: 12 }}>
                      <div style={{ display: "grid", gap: 6 }}>
                        <div
                          style={{
                            fontWeight: 900,
                            color: "#f2f2f2",
                            fontSize: 20,
                          }}
                        >
                          Pendentes
                        </div>
                        <div
                          style={{
                            color: "rgba(242,242,242,0.70)",
                            lineHeight: 1.6,
                          }}
                        >
                          Revisar indicações ainda não concluídas e acompanhar o fluxo
                          em aberto.
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <span style={getInfoBadgeStyle()}>Leitura liberada</span>
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          className="gp-btn"
                          onClick={() => navigate("/indicacoes/pendentes")}
                        >
                          Ver pendentes
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={UI.softCard}>
                    <div style={{ display: "grid", gap: 12 }}>
                      <div style={{ display: "grid", gap: 6 }}>
                        <div
                          style={{
                            fontWeight: 900,
                            color: "#f2f2f2",
                            fontSize: 20,
                          }}
                        >
                          Aprovadas
                        </div>
                        <div
                          style={{
                            color: "rgba(242,242,242,0.70)",
                            lineHeight: 1.6,
                          }}
                        >
                          Acompanhar movimentações já validadas dentro da estrutura
                          institucional.
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <span style={getInfoBadgeStyle()}>Histórico liberado</span>
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          className="gp-btn"
                          onClick={() => navigate("/indicacoes/aprovadas")}
                        >
                          Ver aprovadas
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={UI.softCard}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "grid", gap: 6 }}>
                      <div
                        style={{
                          fontWeight: 900,
                          color: "#f2f2f2",
                          fontSize: 18,
                        }}
                      >
                        Diretriz operacional
                      </div>
                      <div
                        style={{
                          color: "rgba(242,242,242,0.70)",
                          lineHeight: 1.6,
                          maxWidth: 920,
                        }}
                      >
                        Use <strong>Nova Indicação</strong> para registrar uma nova
                        entrada ou uma substituição de cargo. Use{" "}
                        <strong>Pendentes</strong> para revisar indicações ainda não
                        concluídas e <strong>Aprovadas</strong> para acompanhar as
                        movimentações já validadas.
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {msg && <div style={UI.infoBox}>{msg}</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
