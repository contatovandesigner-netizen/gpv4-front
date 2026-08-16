// src/lib/supabase.tsx

import { createClient } from "@supabase/supabase-js";

// ==============================
// ENV
// ==============================
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "ENV do Supabase ausente. Verifique .env.local (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY) e reinicie o Vite."
  );
}

const parsedSupabaseUrl = new URL(supabaseUrl);
const isLocalSupabase = ["127.0.0.1", "localhost", "::1"].includes(parsedSupabaseUrl.hostname);
const isHostedSupabase = parsedSupabaseUrl.protocol === "https:" && parsedSupabaseUrl.hostname.endsWith(".supabase.co");
const localOnly = import.meta.env.VITE_SUPABASE_LOCAL_ONLY === "true";

if (!isLocalSupabase && !isHostedSupabase) {
  throw new Error(
    `VITE_SUPABASE_URL inválida: ${supabaseUrl}. Use uma instância local ou um projeto Supabase HTTPS.`
  );
}

if (localOnly && !isLocalSupabase) {
  throw new Error("Modo local protegido: conexão com Supabase remoto bloqueada.");
}

// ==============================
// CLIENT SUPABASE LIMPO
// ==============================
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },

  db: {
    schema: "gp",
  },
});
