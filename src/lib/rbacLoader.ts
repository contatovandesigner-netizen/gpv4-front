// src/lib/rbacLoader.ts
// RBAC Loader Oficial — GPV4-FRONT
// Fonte de verdade: users_profile + role_assignments
// Regra: default deny | considerar somente roles ACTIVE

import { supabase } from "./supabase";
import type { GpRole, UsersProfile } from "./rbac";

export type RbacSnapshot = {
  userId: string;
  profile: UsersProfile;
  roles: GpRole[];
};

/**
 * Carrega o snapshot RBAC do usuário autenticado.
 * - NÃO usa React
 * - NÃO cria listener
 * - NÃO causa loop
 */
export async function loadRbacSnapshot(): Promise<RbacSnapshot> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("RBAC: usuário não autenticado");
  }

  const userId = user.id;

  const [{ data: profile, error: profileError }, { data: roles, error: rolesError }] =
    await Promise.all([
      supabase
        .from("users_profile")
        .select("user_id,full_name,created_at")
        .eq("user_id", userId)
        .single(),

      supabase
        .from("role_assignments")
        .select("role")
        .eq("user_id", userId)
        .eq("status", "ACTIVE"),
    ]);

  if (profileError) {
    throw profileError;
  }

  if (rolesError) {
    throw rolesError;
  }

  return {
    userId,
    profile,
    roles: (roles ?? []).map((r: any) => r.role as GpRole),
  };
}
