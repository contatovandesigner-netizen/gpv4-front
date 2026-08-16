import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";

const UI = {
  page: {
    minHeight: "100vh",
    background: "var(--bg-0)",
    color: "var(--text)",
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    padding: "48px 24px",
  } as CSSProperties,
  shell: {
    width: "100%",
    maxWidth: 820,
  } as CSSProperties,
  card: {
    background:
      "linear-gradient(180deg, rgba(5,24,20,0.92) 0%, rgba(4,18,15,0.94) 100%)",
    border: "1px solid rgba(211,160,40,0.16)",
    borderRadius: 24,
    padding: 32,
    boxShadow: "0 18px 48px rgba(0,0,0,0.28)",
  } as CSSProperties,
  eyebrow: {
    color: "#d3a028",
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    opacity: 0.92,
    marginBottom: 10,
  } as CSSProperties,
  title: {
    margin: 0,
    fontSize: "clamp(2.1rem, 4vw, 3rem)",
    lineHeight: 1.05,
    fontWeight: 900,
    letterSpacing: "-0.02em",
    color: "#d3a028",
  } as CSSProperties,
  subtitle: {
    marginTop: 14,
    marginBottom: 28,
    color: "rgba(242,242,242,0.82)",
    fontSize: 16,
    lineHeight: 1.6,
    maxWidth: 720,
  } as CSSProperties,
  fieldCard: {
    background: "rgba(4, 18, 15, 0.56)",
    border: "1px solid rgba(211,160,40,0.12)",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  } as CSSProperties,
  label: {
    display: "block",
    marginBottom: 8,
    color: "var(--title)",
    fontWeight: 700,
    fontSize: 15,
  } as CSSProperties,
  input: {
    width: "100%",
    padding: "14px 16px",
    borderRadius: 12,
    border: "1px solid rgba(211,160,40,0.18)",
    background: "rgba(3, 14, 12, 0.82)",
    color: "var(--text)",
    outline: "none",
    boxSizing: "border-box",
    fontSize: 15,
  } as CSSProperties,
  helper: {
    marginTop: 8,
    fontSize: 13,
    color: "rgba(242,242,242,0.68)",
    lineHeight: 1.5,
  } as CSSProperties,
  errorBox: {
    marginBottom: 18,
    padding: "14px 16px",
    borderRadius: 12,
    border: "1px solid rgba(239, 68, 68, 0.25)",
    background: "rgba(127, 29, 29, 0.18)",
    color: "#fecaca",
  } as CSSProperties,
  infoBox: {
    marginBottom: 18,
    padding: "14px 16px",
    borderRadius: 12,
    border: "1px solid rgba(211,160,40,0.14)",
    background: "rgba(4,18,15,0.48)",
    color: "rgba(242,242,242,0.80)",
    lineHeight: 1.6,
  } as CSSProperties,
  actions: {
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    alignItems: "center",
  } as CSSProperties,
  iconButton: {
    position: "absolute",
    top: "50%",
    right: 12,
    transform: "translateY(-50%)",
    border: "none",
    background: "transparent",
    color: "var(--title)",
    cursor: "pointer",
    padding: 4,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  } as CSSProperties,
};

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.6 6.2A10.9 10.9 0 0 1 12 6c6.5 0 10 6 10 6a18.5 18.5 0 0 1-4.3 4.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6.1 6.9A18.9 18.9 0 0 0 2 12s3.5 6 10 6c1.6 0 3-.3 4.2-.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.9 9.9A3 3 0 0 0 14.1 14.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function normalizePassword(value: string): string {
  return value.trim();
}

function getErroUsuarioJaExiste(message: string): boolean {
  const mensagem = message.toLowerCase();

  return (
    mensagem.includes("already registered") ||
    mensagem.includes("user already registered") ||
    mensagem.includes("already been registered") ||
    mensagem.includes("user already exists") ||
    mensagem.includes("email already exists") ||
    mensagem.includes("já está registrado") ||
    mensagem.includes("já cadastrado") ||
    mensagem.includes("usuário já existe") ||
    mensagem.includes("duplicate")
  );
}

export default function PrimeiroAcesso() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const emailIndicado = searchParams.get("email")?.trim().toLowerCase();
    if (emailIndicado) setEmail(emailIndicado);
  }, [searchParams]);

  async function buscarIndicacaoPendente(emailNormalizado: string): Promise<boolean> {
    const { data, error } = await supabase
      .schema("gp")
      .rpc("rpc_consultar_primeiro_acesso", {
        p_email: emailNormalizado,
      });

    if (error) {
      throw new Error(error.message);
    }

    return Boolean((data as { liberado?: boolean } | null)?.liberado);
  }

  async function autenticarParaCriarProfile(
    emailNormalizado: string,
    senhaNormalizada: string
  ): Promise<string> {
    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: emailNormalizado,
        password: senhaNormalizada,
      });

    if (signInError) {
      throw new Error(
        signInError.message ||
          "Conta criada, mas não foi possível validar a sessão para preparar o perfil do usuário."
      );
    }

    const userId = signInData.user?.id;

    if (!userId) {
      throw new Error("Sessão inválida após autenticação.");
    }

    return userId;
  }

  async function handlePrimeiroAcesso(e: FormEvent) {
    e.preventDefault();

    setErro(null);
    setInfo(null);
    setLoading(true);

    try {
      const emailNormalizado = normalizeEmail(email);
      const senhaNormalizada = normalizePassword(password);

      if (!emailNormalizado) {
        setErro("Informe o e-mail.");
        return;
      }

      if (!senhaNormalizada) {
        setErro("Informe a senha.");
        return;
      }

      if (senhaNormalizada.length < 6) {
        setErro("A senha precisa ter pelo menos 6 caracteres.");
        return;
      }

      const possuiIndicacaoPendente = await buscarIndicacaoPendente(emailNormalizado);

      if (!possuiIndicacaoPendente) {
        setErro(
          "Não existe indicação pendente para este e-mail. Confira o e-mail informado ou solicite nova indicação ao superior responsável."
        );
        return;
      }

      const { error: signUpError } = await supabase.auth.signUp({
        email: emailNormalizado,
        password: senhaNormalizada,
      });

      if (signUpError && !getErroUsuarioJaExiste(signUpError.message ?? "")) {
        setErro(
          signUpError.message || "Não foi possível criar a credencial de acesso."
        );
        return;
      }

      await autenticarParaCriarProfile(
        emailNormalizado,
        senhaNormalizada
      );

      const { error: ativacaoError } = await supabase
        .schema("gp")
        .rpc("rpc_ativar_usuario_primeiro_acesso", {
          p_email: emailNormalizado,
        });

      if (ativacaoError) {
        throw new Error(
          ativacaoError.message ||
            "Conta criada, mas não foi possível ativar a indicação automaticamente."
        );
      }

      await supabase.auth.signOut();

      setInfo("Conta criada e indicação ativada com sucesso. Faça login para acessar sua área operacional.");
      navigate("/login", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao concluir o primeiro acesso.";
      setErro(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={UI.page}>
      <div style={UI.shell}>
        <div style={UI.card}>
          <div style={UI.eyebrow}>Criação de credencial</div>
          <h1 style={UI.title}>Primeiro Acesso</h1>

          <p style={UI.subtitle}>
            Esta tela é exclusiva para pessoas que já foram indicadas pelos
            superiores e ainda estão com a indicação pendente no sistema. Aqui o
            usuário define a própria senha e ativa automaticamente sua permissão
            operacional vinculada à indicação.
          </p>

          <div style={UI.infoBox}>
            Use exatamente o mesmo e-mail que foi indicado pelos superiores. Sem
            indicação pendente, o primeiro acesso não será liberado. Esta etapa
            cria a credencial, prepara o perfil obrigatório e ativa a role indicada
            conforme a governança registrada no banco.
          </div>

          <form onSubmit={handlePrimeiroAcesso}>
            <div style={UI.fieldCard}>
              <label htmlFor="primeiro-acesso-email" style={UI.label}>
                E-mail indicado
              </label>
              <input
                id="primeiro-acesso-email"
                name="email"
                type="email"
                value={email}
                required
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="Digite o e-mail indicado"
                style={UI.input}
              />
            </div>

            <div style={UI.fieldCard}>
              <label htmlFor="primeiro-acesso-senha" style={UI.label}>
                Criar senha
              </label>

              <div style={{ position: "relative" }}>
                <input
                  id="primeiro-acesso-senha"
                  name="password"
                  type={mostrarSenha ? "text" : "password"}
                  value={password}
                  required
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Defina sua senha de acesso"
                  style={{ ...UI.input, paddingRight: 52 }}
                />

                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  title={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  style={UI.iconButton}
                >
                  <EyeIcon open={mostrarSenha} />
                </button>
              </div>

              <div style={UI.helper}>
                A senha será usada no login após a ativação automática da indicação.
                Mínimo de 6 caracteres.
              </div>
            </div>

            {erro && <div style={UI.errorBox}>{erro}</div>}
            {info && <div style={UI.infoBox}>{info}</div>}

            <div style={UI.actions}>
              <button type="submit" className="gp-btn" disabled={loading}>
                {loading ? "Criando conta..." : "Criar conta"}
              </button>

              <button
                type="button"
                className="gp-btn"
                onClick={() => navigate("/login")}
                disabled={loading}
              >
                Voltar ao login
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
