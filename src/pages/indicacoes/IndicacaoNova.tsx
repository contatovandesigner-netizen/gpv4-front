import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";

type AcaoTipo = "INDICAR" | "SUBSTITUIR";

type RoleOption =
  | "CIO_ADJ"
  | "COORD_GERAL"
  | "COORDENADOR DE COMUNICACAO"
  | "COORDENADOR DE MIDIAS DIGITAIS"
  | "COORDENADOR DE MATERIAIS DIGITAIS"
  | "COORDENADOR DE TERRITORIO"
  | "COORDENADOR DE CADASTROS"
  | "COORDENADOR DE MOBILIZACAO"
  | "COORDENADOR DE LOGISTICA"
  | "COORDENADOR DE OPERACOES DE CAMPO"
  | "COORDENADOR JURIDICO"
  | "COORDENADOR CONTABIL FINANCEIRO"
  | "COORDENADOR DE AUDITORIA E CONTROLE"
  | "COORDENADOR DE AGENDA E EVENTOS"
  | "ASSESSOR"
  | "COLABORADOR"
  | "APOIADOR";

type PastaCode =
  | "COMUNICACAO"
  | "MIDIAS"
  | "MATERIAIS"
  | "TERRITORIO"
  | "CADASTROS"
  | "MOBILIZACAO"
  | "LOGISTICA"
  | "OPERACOES"
  | "JURIDICO"
  | "CONTABIL_FINANCEIRO"
  | "AUDITORIA_CONTROLE"
  | "AGENDA_EVENTOS";

type PastaOption = {
  id: string;
  codigo: PastaCode;
  titulo: string;
};

type RoleRow = {
  role: string;
};

type IndicacaoRow = {
  id: string;
  email: string;
  role_indicada: string;
  pasta_id: string | null;
  status_indicacao: string | null;
  created_at: string | null;
};

const PASTAS_OFICIAIS: PastaOption[] = [
  {
    id: "c833b03f-05e4-4b57-862a-78cc103e8d7f",
    codigo: "AGENDA_EVENTOS",
    titulo: "Coordenação de Agenda e Eventos",
  },
  {
    id: "489e4d56-664c-4a4c-b2a3-6da9fc2d0db5",
    codigo: "AUDITORIA_CONTROLE",
    titulo: "Coordenação de Auditoria e Controle",
  },
  {
    id: "f0477fd7-be59-4582-83d4-607bf47992c2",
    codigo: "CADASTROS",
    titulo: "Coordenação de Cadastros",
  },
  {
    id: "b2f5e647-9c15-4f46-b802-11f99fc6020c",
    codigo: "COMUNICACAO",
    titulo: "Coordenação de Comunicação",
  },
  {
    id: "f1bfcfa2-4855-4c63-81b4-0e2f71b62467",
    codigo: "CONTABIL_FINANCEIRO",
    titulo: "Coordenação Contábil / Financeira",
  },
  {
    id: "259ebef3-174e-4c26-a51d-95b57b997742",
    codigo: "JURIDICO",
    titulo: "Coordenação Jurídica",
  },
  {
    id: "55cea944-6540-4b5c-abee-070e7d309c85",
    codigo: "LOGISTICA",
    titulo: "Coordenação de Logística",
  },
  {
    id: "daa94020-5e1b-478d-8d3c-4793dc34989b",
    codigo: "MATERIAIS",
    titulo: "Coordenação de Materiais",
  },
  {
    id: "71642fd1-7635-4775-a7ca-56fa854bcabe",
    codigo: "MIDIAS",
    titulo: "Coordenação de Mídias Digitais",
  },
  {
    id: "ebffef0b-2186-421e-a94d-e69687787fdc",
    codigo: "MOBILIZACAO",
    titulo: "Coordenação de Mobilização",
  },
  {
    id: "feb1bc8d-8c7a-45cf-bcf3-281e9d819a86",
    codigo: "OPERACOES",
    titulo: "Coordenação de Operações de Campo",
  },
  {
    id: "9eb24bf5-29c9-46c6-902a-1be2768cdf19",
    codigo: "TERRITORIO",
    titulo: "Coordenação de Território",
  },
];

const ROLE_TO_PASTA: Partial<Record<RoleOption, PastaCode>> = {
  "COORDENADOR DE COMUNICACAO": "COMUNICACAO",
  "COORDENADOR DE MIDIAS DIGITAIS": "MIDIAS",
  "COORDENADOR DE MATERIAIS DIGITAIS": "MATERIAIS",
  "COORDENADOR DE TERRITORIO": "TERRITORIO",
  "COORDENADOR DE CADASTROS": "CADASTROS",
  "COORDENADOR DE MOBILIZACAO": "MOBILIZACAO",
  "COORDENADOR DE LOGISTICA": "LOGISTICA",
  "COORDENADOR DE OPERACOES DE CAMPO": "OPERACOES",
  "COORDENADOR JURIDICO": "JURIDICO",
  "COORDENADOR CONTABIL FINANCEIRO": "CONTABIL_FINANCEIRO",
  "COORDENADOR DE AUDITORIA E CONTROLE": "AUDITORIA_CONTROLE",
  "COORDENADOR DE AGENDA E EVENTOS": "AGENDA_EVENTOS",
};

const ROLES_CIO: RoleOption[] = [
  "CIO_ADJ",
  "COORD_GERAL",
  "COORDENADOR DE COMUNICACAO",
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
  "COORDENADOR DE AGENDA E EVENTOS",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
];

const ROLES_CIO_ADJ: RoleOption[] = [
  "COORD_GERAL",
  "COORDENADOR DE COMUNICACAO",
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
  "COORDENADOR DE AGENDA E EVENTOS",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
];

const ROLES_COORD_GERAL: RoleOption[] = [
  "COORDENADOR DE COMUNICACAO",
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
  "COORDENADOR DE AGENDA E EVENTOS",
  "ASSESSOR",
  "COLABORADOR",
  "APOIADOR",
];

const MULTIPLOS_ROLES: RoleOption[] = ["ASSESSOR", "COLABORADOR", "APOIADOR"];

const STATUS_INDICACAO = {
  PENDING: "pending",
  ACTIVATED: "activated",
  REJECTED: "rejected",
} as const;

const UI = {
  container: {
    maxWidth: 980,
    margin: "0 auto",
    padding: "28px 24px 40px",
  } as const,
  pageShell: {
    display: "grid",
    gap: 24,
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
    marginTop: 4,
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
  } as const,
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
  label: {
    display: "block",
    marginBottom: 8,
    color: "var(--title)",
    fontWeight: 700,
    fontSize: 15,
  } as const,
  field: {
    width: "100%",
    boxSizing: "border-box" as const,
    minHeight: 52,
    padding: "14px 16px",
    borderRadius: 14,
    border: "1px solid rgba(211,160,40,0.18)",
    background: "rgba(3, 14, 12, 0.82)",
    color: "var(--text)",
    outline: "none",
    fontSize: 15,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.02)",
  } as const,
  helper: {
    marginTop: 8,
    fontSize: 13,
    color: "rgba(242,242,242,0.62)",
    lineHeight: 1.5,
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

function getAllowedRoles(userRoles: string[]): RoleOption[] {
  if (userRoles.includes("CIO")) return ROLES_CIO;
  if (userRoles.includes("CIO_ADJ")) return ROLES_CIO_ADJ;
  if (userRoles.includes("COORD_GERAL")) return ROLES_COORD_GERAL;
  return [];
}

function isCoordinatorRole(role: RoleOption): boolean {
  return role in ROLE_TO_PASTA;
}

function isMultipleRole(role: RoleOption): boolean {
  return MULTIPLOS_ROLES.includes(role);
}

function requiresPasta(role: RoleOption): boolean {
  return isCoordinatorRole(role);
}

function getPastaByCode(code: PastaCode): PastaOption | undefined {
  return PASTAS_OFICIAIS.find((p) => p.codigo === code);
}

function getPastaById(id: string): PastaOption | undefined {
  return PASTAS_OFICIAIS.find((p) => p.id === id);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function fmtDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR");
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

export default function IndicacaoNova() {
  const navigate = useNavigate();

  const [loadingBase, setLoadingBase] = useState(true);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [acao, setAcao] = useState<AcaoTipo>("INDICAR");
  const [emailNovo, setEmailNovo] = useState("");
  const [emailAtual, setEmailAtual] = useState("");
  const [role, setRole] = useState<RoleOption>("COLABORADOR");
  const [pastaId, setPastaId] = useState("");

  useEffect(() => {
    async function carregarBase() {
      setLoadingBase(true);
      setMsg(null);

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          setMsg("Usuário não autenticado.");
          return;
        }

        const { data: rolesData, error: rolesError } = await supabase
          .schema("gp")
          .from("role_assignments")
          .select("role")
          .eq("user_id", user.id)
          .eq("status", "ACTIVE");

        if (rolesError) {
          setMsg(rolesError.message);
          return;
        }

        const roles = ((rolesData ?? []) as RoleRow[]).map((r) => r.role);
        setUserRoles(roles);
      } catch {
        setMsg("Erro ao carregar permissões da tela.");
      } finally {
        setLoadingBase(false);
      }
    }

    carregarBase();
  }, []);

  const allowedRoles = useMemo(() => getAllowedRoles(userRoles), [userRoles]);

  useEffect(() => {
    if (allowedRoles.length === 0) return;

    if (!allowedRoles.includes(role)) {
      setRole(allowedRoles[0]);
    }
  }, [allowedRoles, role]);

  useEffect(() => {
    if (!role) return;

    if (isCoordinatorRole(role)) {
      const pastaCode = ROLE_TO_PASTA[role];
      if (pastaCode) {
        const pasta = getPastaByCode(pastaCode);
        setPastaId(pasta?.id ?? "");
      }
      return;
    }

    setPastaId("");
  }, [role]);

  const pastaTravada = isCoordinatorRole(role);
  const pastaObrigatoria = requiresPasta(role);
  const cargoMultiplo = isMultipleRole(role);
  const pastaSelecionada = getPastaById(pastaId);

  async function buscarIndicacoesPorEmail(email: string) {
    const emailNormalizado = normalizeEmail(email);

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_indicacoes")
      .select("id,email,role_indicada,pasta_id,status_indicacao,created_at")
      .eq("email", emailNormalizado)
      .in("status_indicacao", [
        STATUS_INDICACAO.PENDING,
        STATUS_INDICACAO.ACTIVATED,
      ])
      .order("created_at", { ascending: false });

    if (error) throw error;

    return (data ?? []) as IndicacaoRow[];
  }

  async function existeIndicacaoConflitante() {
    if (cargoMultiplo) return false;

    let query = supabase
      .schema("gp")
      .from("gp_indicacoes")
      .select("id", { count: "exact", head: true })
      .eq("role_indicada", role)
      .in("status_indicacao", [
        STATUS_INDICACAO.PENDING,
        STATUS_INDICACAO.ACTIVATED,
      ]);

    if (pastaObrigatoria && pastaId) {
      query = query.eq("pasta_id", pastaId);
    } else {
      query = query.is("pasta_id", null);
    }

    const { count, error } = await query;

    if (error) throw error;

    return (count ?? 0) > 0;
  }

  async function existeIndicacaoAtualParaSubstituir(email: string) {
    const emailNormalizado = normalizeEmail(email);

    let query = supabase
      .schema("gp")
      .from("gp_indicacoes")
      .select("id", { count: "exact", head: true })
      .eq("email", emailNormalizado)
      .eq("role_indicada", role)
      .in("status_indicacao", [
        STATUS_INDICACAO.PENDING,
        STATUS_INDICACAO.ACTIVATED,
      ]);

    if (pastaObrigatoria && pastaId) {
      query = query.eq("pasta_id", pastaId);
    } else {
      query = query.is("pasta_id", null);
    }

    const { count, error } = await query;

    if (error) throw error;

    return (count ?? 0) > 0;
  }

  async function existeCadastroPrevio(email: string) {
    const emailNormalizado = normalizeEmail(email);

    const { data, error } = await supabase
      .schema("gp")
      .from("gp_colaboradores_apoiadores")
      .select("id")
      .eq("email", emailNormalizado)
      .limit(1);

    if (error) throw error;

    return (data ?? []).length > 0;
  }

  function montarResumoIndicacoes(indicacoes: IndicacaoRow[]) {
    return indicacoes
      .map((item, index) => {
        const pasta = item.pasta_id
          ? getPastaById(item.pasta_id)?.titulo ?? item.pasta_id
          : "Sem pasta";
        const status = item.status_indicacao ?? "-";
        const data = fmtDateTimeBR(item.created_at);
        return `${index + 1}. ${item.role_indicada} • ${status} • ${pasta} • ${data}`;
      })
      .join("\n");
  }

  async function validarDuplicidadeDeEmail(emailNormalizado: string) {
    const indicacoesExistentes = await buscarIndicacoesPorEmail(emailNormalizado);

    if (indicacoesExistentes.length === 0) return true;

    const resumo = montarResumoIndicacoes(indicacoesExistentes);
    const existeMesmoCargo = indicacoesExistentes.some((item) => {
      const mesmaPasta = pastaObrigatoria
        ? item.pasta_id === pastaId
        : item.pasta_id == null;
      return item.role_indicada === role && mesmaPasta;
    });

    if (!cargoMultiplo && existeMesmoCargo) {
      setMsg(
        `Este e-mail já possui indicação ativa/pendente para ${role}. Use SUBSTITUIR ou escolha outro e-mail.\n\nHistórico:\n${resumo}`
      );
      return false;
    }

    const confirmar = window.confirm(
      `Este e-mail já possui indicação(ões) registrada(s).\n\n${resumo}\n\nDeseja indicar novamente para ${role}?`
    );

    if (!confirmar) {
      setMsg("Operação cancelada pelo operador.");
      return false;
    }

    return true;
  }

  async function executarMovimentacaoViaRpc(
    emailNormalizado: string,
    acaoAtual: AcaoTipo
  ) {
    const { error } = await supabase
      .schema("gp")
      .rpc("rpc_indicar_ou_substituir_usuario", {
        p_email: emailNormalizado,
        p_role: role,
        p_pasta_id: pastaObrigatoria ? pastaId : null,
        p_acao: acaoAtual,
      });

    if (error) {
      throw error;
    }
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();

    setLoading(true);
    setMsg(null);

    try {
      if (!allowedRoles.includes(role)) {
        setMsg("Você não tem permissão para indicar este cargo.");
        return;
      }

      const emailNovoNormalizado = normalizeEmail(emailNovo);
      const emailAtualNormalizado = normalizeEmail(emailAtual);

      if (!emailNovoNormalizado) {
        setMsg("Informe o e-mail do indicado.");
        return;
      }

      if (acao === "SUBSTITUIR" && !emailAtualNormalizado) {
        setMsg("Informe o e-mail atual para substituição.");
        return;
      }

      if (
        acao === "SUBSTITUIR" &&
        emailAtualNormalizado === emailNovoNormalizado
      ) {
        setMsg("O e-mail atual não pode ser igual ao novo e-mail.");
        return;
      }

      if (pastaObrigatoria && !pastaId) {
        setMsg("Selecione a pasta da indicação.");
        return;
      }

      const possuiCadastroPrevio = await existeCadastroPrevio(emailNovoNormalizado);

      if (!possuiCadastroPrevio) {
        setMsg(
          "Este e-mail não possui cadastro prévio no sistema. Solicite o cadastro inicial para habilitar a indicação."
        );
        return;
      }

      if (acao === "INDICAR") {
        const podeSeguir = await validarDuplicidadeDeEmail(emailNovoNormalizado);
        if (!podeSeguir) return;
      }

      if (acao === "INDICAR" && !cargoMultiplo) {
        const conflito = await existeIndicacaoConflitante();
        if (conflito) {
          setMsg(
            "Este cargo já possui indicação pendente/ativa. Para cargos únicos, use SUBSTITUIR."
          );
          return;
        }
      }

      if (acao === "SUBSTITUIR") {
        const existeAtual = await existeIndicacaoAtualParaSubstituir(
          emailAtualNormalizado
        );

        if (!existeAtual) {
          setMsg(
            "Não existe indicação ativa/pendente compatível com o e-mail atual, cargo e pasta informados."
          );
          return;
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setMsg("Usuário não autenticado.");
        return;
      }

      await executarMovimentacaoViaRpc(emailNovoNormalizado, acao);

      window.alert("Movimentação registrada com sucesso.");
      navigate("/indicacoes");
    } catch (error: any) {
      setMsg(error?.message ?? "Erro inesperado ao salvar movimentação.");
    } finally {
      setLoading(false);
    }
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
              gap: 18,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 12, flex: "1 1 640px" }}>
              <div style={UI.eyebrow}>Movimentação de estrutura</div>
              <h1 style={UI.title}>Movimentação de Estrutura</h1>
              <p style={UI.subtitle}>
                Use esta tela para indicar ou substituir cargos da estrutura.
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
                Regra aplicada: CIO não entra neste fluxo comum. Cargos de coordenação
                são únicos por função. Assessor, Colaborador e Apoiador podem ter
                múltiplos indicados e não exigem pasta.
              </p>
            </div>

            <button
              className="gp-btn"
              onClick={() => navigate("/indicacoes")}
              style={{ alignSelf: "flex-start" }}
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
            {renderResumoCard("Fluxo", acao, "tipo de movimentação")}
            {renderResumoCard(
              "Cargo",
              cargoMultiplo ? "MÚLTIPLO" : "ÚNICO",
              cargoMultiplo ? "permite múltiplos" : "ocupação única"
            )}
            {renderResumoCard(
              "Pasta",
              pastaObrigatoria ? "OBRIGATÓRIA" : "LIVRE",
              pastaObrigatoria ? "vinculada ao cargo" : "não se aplica"
            )}
            {renderResumoCard("Origem", "Estrutura", "governança oficial")}
          </div>
        </section>

        <section style={UI.sectionCard}>
          <div style={{ display: "grid", gap: 18 }}>
            <div style={UI.eyebrow}>Ação operacional</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#d3a028" }}>
              Formulário de movimentação
            </div>

            {loadingBase ? (
              <div style={UI.infoBox}>Carregando estrutura...</div>
            ) : allowedRoles.length === 0 ? (
              <div style={UI.infoBox}>
                Você não possui permissão para movimentar indicações.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 18, maxWidth: 720 }}>
                <form onSubmit={handleSalvar}>
                  <div style={{ display: "grid", gap: 16 }}>
                    <div style={UI.softCard}>
                      <label style={UI.label}>Tipo de ação</label>
                      <select
                        value={acao}
                        onChange={(e) => setAcao(e.target.value as AcaoTipo)}
                        style={UI.field}
                      >
                        <option value="INDICAR">INDICAR</option>
                        <option value="SUBSTITUIR">SUBSTITUIR</option>
                      </select>
                    </div>

                    {acao === "SUBSTITUIR" && (
                      <div style={UI.softCard}>
                        <label style={UI.label}>E-mail atual</label>
                        <input
                          type="email"
                          required
                          value={emailAtual}
                          onChange={(e) => setEmailAtual(e.target.value)}
                          placeholder="E-mail da pessoa que sairá da função"
                          style={UI.field}
                        />
                        <div style={UI.helper}>
                          Este campo é validado no front para confirmar que existe uma
                          indicação ativa/pendente compatível antes de chamar a RPC.
                        </div>
                      </div>
                    )}

                    <div style={UI.softCard}>
                      <label style={UI.label}>E-mail do indicado</label>
                      <input
                        type="email"
                        required
                        value={emailNovo}
                        onChange={(e) => setEmailNovo(e.target.value)}
                        placeholder="E-mail da nova indicação"
                        style={UI.field}
                      />
                    </div>

                    <div style={UI.softCard}>
                      <label style={UI.label}>Cargo</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value as RoleOption)}
                        style={UI.field}
                      >
                        {allowedRoles.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={UI.softCard}>
                      <label style={UI.label}>Pasta</label>
                      <select
                        value={pastaId}
                        onChange={(e) => setPastaId(e.target.value)}
                        disabled={!pastaObrigatoria || pastaTravada}
                        style={{
                          ...UI.field,
                          opacity: !pastaObrigatoria || pastaTravada ? 0.72 : 1,
                          cursor:
                            !pastaObrigatoria || pastaTravada
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        <option value="">
                          {pastaObrigatoria ? "Selecione a pasta" : "Não se aplica"}
                        </option>

                        {PASTAS_OFICIAIS.map((pasta) => (
                          <option key={pasta.id} value={pasta.id}>
                            {pasta.titulo}
                          </option>
                        ))}
                      </select>

                      {pastaTravada && pastaSelecionada && (
                        <div style={UI.helper}>
                          Pasta vinculada automaticamente ao cargo:{" "}
                          <strong>{pastaSelecionada.titulo}</strong>
                        </div>
                      )}

                      {!pastaObrigatoria && (
                        <div style={UI.helper}>Este cargo não exige pasta.</div>
                      )}
                    </div>

                    <div style={UI.infoBox}>
                      {cargoMultiplo
                        ? "Este cargo permite múltiplos representantes e não exige pasta."
                        : "Este cargo é de ocupação única. Se já existir ocupante, use SUBSTITUIR."}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: 12,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <button className="gp-btn" type="submit" disabled={loading}>
                        {loading ? "Salvando..." : "Salvar movimentação"}
                      </button>

                      <button
                        className="gp-btn"
                        type="button"
                        onClick={() => navigate("/indicacoes")}
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {msg && <div style={UI.infoBox}>{msg}</div>}
          </div>
        </section>
      </div>
    </div>
  );
}