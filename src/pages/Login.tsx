// src/pages/Login.tsx

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Location } from "react-router-dom";
import { supabase } from "../lib/supabase";

type LoginLocationState = {
  from?:
    | Location
    | {
        pathname?: string;
        search?: string;
        hash?: string;
      };
};

type LoginResult = Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;

const DASHBOARD_ROLES = new Set(["CIO", "CIO_ADJ", "COORD_GERAL"]);

function getSafeRedirectPath(state: LoginLocationState | null): string {
  const from = state?.from;

  const pathname =
    from?.pathname && typeof from.pathname === "string"
      ? from.pathname
      : null;

  const search =
    from?.search && typeof from.search === "string" ? from.search : "";

  const hash = from?.hash && typeof from.hash === "string" ? from.hash : "";

  if (!pathname) return "/dashboard";

  const blockedPaths = [
    "/",
    "/login",
    "/register",
    "/acesso-agenda",
    "/primeiro-acesso",
  ];

  if (blockedPaths.includes(pathname)) return "/dashboard";

  return `${pathname}${search}${hash}`;
}

function signInWithTimeout(
  email: string,
  password: string,
  timeoutMs = 10000
): Promise<LoginResult> {
  return new Promise((resolve, reject) => {
    let finished = false;

    const timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      reject(new Error("TIMEOUT_LOGIN"));
    }, timeoutMs);

    supabase.auth
      .signInWithPassword({ email, password })
      .then((result) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        resolve(result);
      })
      .catch((err) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

async function userHasDashboardAccess(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .schema("gp")
    .from("role_assignments")
    .select("role,status")
    .eq("user_id", userId)
    .eq("status", "ACTIVE");

  if (error) {
    console.error("[Login] Erro ao carregar roles ativas:", error);
    return false;
  }

  return (data ?? []).some((row) => {
    const role = typeof row.role === "string" ? row.role : "";
    return DASHBOARD_ROLES.has(role);
  });
}

function isBlockedLoginPath(pathname: string): boolean {
  return [
    "/",
    "/login",
    "/register",
    "/acesso-agenda",
    "/primeiro-acesso",
  ].includes(pathname);
}

function resolvePostLoginRedirect(
  requestedPath: string,
  hasDashboardAccess: boolean
): string {
  if (hasDashboardAccess) {
    return isBlockedLoginPath(requestedPath) ? "/dashboard" : requestedPath;
  }

  return "/agenda";
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef<HTMLFormElement | null>(null);

  const state = location.state as LoginLocationState | null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    try {
      setLoading(true);
      setError(null);

      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail || !password) {
        setError("Informe e-mail e senha para continuar.");
        return;
      }

      const { data, error } = await signInWithTimeout(
        normalizedEmail,
        password,
        10000
      );

      if (error) {
        console.error("[Login] Erro no signInWithPassword:", error);
        setError("E-mail ou senha inválidos.");
        return;
      }

      const userId = data.user?.id ?? data.session?.user?.id ?? null;
      const hasSession = Boolean(data.session?.access_token);
      const hasUser = Boolean(userId);

      if (!hasSession || !hasUser || !userId) {
        console.error("[Login] Sessão não retornada pelo Supabase:", data);
        setError("Sessão não estabelecida corretamente. Tente novamente.");
        return;
      }

      localStorage.removeItem("gp_force_public");

      const requestedPath = getSafeRedirectPath(state);
      const hasDashboardAccess = await userHasDashboardAccess(userId);
      const destino = resolvePostLoginRedirect(
        requestedPath,
        hasDashboardAccess
      );

      navigate(destino, { replace: true });
    } catch (err) {
      console.error("[Login] Erro inesperado:", err);

      if (err instanceof Error && err.message === "TIMEOUT_LOGIN") {
        setError(
          "O login demorou mais que o esperado. Verifique sua conexão e tente novamente."
        );
      } else {
        setError("Não foi possível entrar agora. Tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  }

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
          width: "min(560px, 100%)",
          borderRadius: 22,
          padding: "42px 28px",
          border: "1px solid rgba(205,160,40,0.25)",
          background: "rgba(6,18,17,0.72)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
          textAlign: "center",
        }}
      >
        <div style={{ marginBottom: 26 }}>
          <div
            style={{
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: 0.2,
              color: "#d3a028",
              lineHeight: 1.1,
            }}
          >
            Login Institucional
          </div>

          <div
            style={{
              marginTop: 14,
              color: "rgba(211,160,40,0.92)",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            Acesso interno para CIO, CIO_ADJ, coordenações e usuários com senha
            já definida.
          </div>
        </div>

        <form
          ref={formRef}
          onSubmit={handleLogin}
          noValidate
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            textAlign: "left",
          }}
        >
          <div>
            <label
              htmlFor="login-email"
              style={{
                display: "block",
                marginBottom: 8,
                color: "#d3a028",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              E-mail
            </label>

            <input
              id="login-email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="Seu e-mail"
              required
              autoComplete="email"
              style={{
                width: "100%",
                height: 50,
                borderRadius: 10,
                border: "1px solid rgba(205,160,40,0.28)",
                background: "rgba(0,0,0,0.18)",
                color: "rgba(255,255,255,0.92)",
                padding: "0 14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              style={{
                display: "block",
                marginBottom: 8,
                color: "#d3a028",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              Senha
            </label>

            <div style={{ position: "relative" }}>
              <input
                id="login-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="Sua senha"
                required
                autoComplete="current-password"
                style={{
                  width: "100%",
                  height: 50,
                  borderRadius: 10,
                  border: "1px solid rgba(205,160,40,0.28)",
                  background: "rgba(0,0,0,0.18)",
                  color: "rgba(255,255,255,0.92)",
                  padding: "0 52px 0 14px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "#d3a028",
                  fontSize: 18,
                  lineHeight: 1,
                }}
              >
                {showPassword ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          {error && (
            <div
              style={{
                marginTop: 4,
                borderRadius: 10,
                border: "1px solid rgba(255, 92, 92, 0.35)",
                background: "rgba(255, 92, 92, 0.10)",
                color: "#ffb3b3",
                padding: "10px 12px",
                fontSize: 13,
              }}
            >
              {error}
            </div>
          )}

          <div style={{ marginTop: 6, textAlign: "center" }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                maxWidth: 340,
                height: 56,
                borderRadius: 10,
                border: "2px solid rgba(205,160,40,0.85)",
                background: "transparent",
                color: "#d3a028",
                fontWeight: 800,
                letterSpacing: 1,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.75 : 1,
              }}
            >
              {loading ? "ENTRANDO..." : "ENTRAR"}
            </button>
          </div>
        </form>

        <div
          style={{
            marginTop: 18,
            fontSize: 12,
            color: "rgba(211,160,40,0.75)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            alignItems: "center",
          }}
        >
          <button
            type="button"
            onClick={() => navigate("/primeiro-acesso")}
            style={{
              cursor: "pointer",
              fontWeight: 800,
              color: "#d3a028",
              background: "transparent",
              border: "none",
              padding: 0,
              fontSize: 12,
            }}
          >
            CRIAR MEU ACESSO DE INDICADO
          </button>

          <button
            type="button"
            onClick={() => navigate("/acesso-agenda")}
            style={{
              cursor: "pointer",
              fontWeight: 800,
              color: "#d3a028",
              background: "transparent",
              border: "none",
              padding: 0,
              fontSize: 12,
            }}
          >
            LOGIN COLABORADOR E APOIADOR
          </button>
        </div>

        <div
          style={{
            marginTop: 22,
            fontSize: 11,
            color: "rgba(211,160,40,0.65)",
          }}
        >
          Plataforma oficial de acesso institucional.
        </div>
      </div>
    </div>
  );
}
