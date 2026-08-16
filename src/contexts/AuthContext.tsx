// src/contexts/AuthContext.tsx

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: string[];

  refreshSession: () => Promise<Session | null>;
  refreshRoles: (userId?: string | null) => Promise<string[]>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function normalizeRole(role: unknown): string {
  return String(role ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function uniqueRoles(rawRoles: unknown[]): string[] {
  return Array.from(new Set(rawRoles.map(normalizeRole).filter(Boolean)));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const mountedRef = useRef(true);

  const refreshRoles = useCallback(
    async (userId?: string | null): Promise<string[]> => {
      try {
        const targetUserId = userId ?? session?.user?.id ?? null;

        if (!targetUserId) {
          if (mountedRef.current) setRoles([]);
          return [];
        }

        const { data, error } = await supabase
          .schema("gp")
          .from("role_assignments")
          .select("role")
          .eq("user_id", targetUserId)
          .eq("status", "ACTIVE");

        if (error) {
          console.error("[AuthContext] Erro ao carregar roles:", error);
          if (mountedRef.current) setRoles([]);
          return [];
        }

        const nextRoles = uniqueRoles((data ?? []).map((row) => row.role));

        if (mountedRef.current) setRoles(nextRoles);

        return nextRoles;
      } catch (err) {
        console.error("[AuthContext] Erro crítico em refreshRoles:", err);
        if (mountedRef.current) setRoles([]);
        return [];
      }
    },
    [session?.user?.id]
  );

  const refreshSession = useCallback(async (): Promise<Session | null> => {
    if (mountedRef.current) setLoading(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("[AuthContext] Erro ao recuperar sessão:", error);

        if (mountedRef.current) {
          setSession(null);
          setUser(null);
          setRoles([]);
        }

        return null;
      }

      const nextSession = data.session ?? null;

      if (mountedRef.current) {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
      }

      if (nextSession?.user?.id) {
        await refreshRoles(nextSession.user.id);
      } else if (mountedRef.current) {
        setRoles([]);
      }

      return nextSession;
    } catch (err) {
      console.error("[AuthContext] Erro inesperado ao recuperar sessão:", err);

      if (mountedRef.current) {
        setSession(null);
        setUser(null);
        setRoles([]);
      }

      return null;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [refreshRoles]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("[AuthContext] Erro ao fazer logout:", err);
    } finally {
      if (mountedRef.current) {
        setSession(null);
        setUser(null);
        setRoles([]);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    void refreshSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, newSession: Session | null) => {
        if (!mountedRef.current) return;

        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (!newSession?.user?.id) {
          setRoles([]);
          setLoading(false);
          return;
        }

        /*
          REGRA CRÍTICA:
          Nunca liberar loading=false antes de carregar roles.
          No F5, os guards dependem das roles para decidir:
          CIO/CIO_ADJ/COORD_GERAL => /dashboard
          demais usuários => /agenda
        */
        setLoading(true);

        window.setTimeout(() => {
          if (!mountedRef.current) return;

          void refreshRoles(newSession.user.id).finally(() => {
            if (mountedRef.current) setLoading(false);
          });
        }, 0);
      }
    );

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [refreshSession, refreshRoles]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      roles,
      refreshSession,
      refreshRoles,
      signOut,
    }),
    [user, session, loading, roles, refreshSession, refreshRoles, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return ctx;
}
