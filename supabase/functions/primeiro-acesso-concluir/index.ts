import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  try {
    const { email, password } = await req.json()

    if (!email || !password) {
      return new Response(
        JSON.stringify({ success: false, message: "Email e senha são obrigatórios." }),
        { status: 400 }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    )

    const gpAdmin = supabaseAdmin.schema("gp")
    const emailNormalizado = String(email).trim().toLowerCase()
    const senhaNormalizada = String(password).trim()

    if (senhaNormalizada.length < 6) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "A senha precisa ter pelo menos 6 caracteres."
        }),
        { status: 400 }
      )
    }

    const { data: cadastro, error: cadastroError } = await gpAdmin
      .from("gp_colaboradores_apoiadores")
      .select("id, email, full_name, status")
      .eq("email", emailNormalizado)
      .eq("status", "active")
      .maybeSingle()

    if (cadastroError) {
      return new Response(
        JSON.stringify({ success: false, message: `Erro ao validar cadastro público: ${cadastroError.message}` }),
        { status: 500 }
      )
    }

    if (!cadastro) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Cadastro público não encontrado ou não aprovado."
        }),
        { status: 403 }
      )
    }

    const { data: indicacao, error: indicacaoError } = await gpAdmin
      .from("gp_indicacoes")
      .select("id, email, role_indicada, status_indicacao")
      .eq("email", emailNormalizado)
      .eq("status_indicacao", "pending")
      .maybeSingle()

    if (indicacaoError) {
      return new Response(
        JSON.stringify({ success: false, message: `Erro ao validar indicação: ${indicacaoError.message}` }),
        { status: 500 }
      )
    }

    if (!indicacao) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Não existe indicação institucional pendente para este e-mail."
        }),
        { status: 403 }
      )
    }

    const { data: existingUsers, error: listUsersError } =
      await supabaseAdmin.auth.admin.listUsers()

    if (listUsersError) {
      return new Response(
        JSON.stringify({ success: false, message: `Erro ao consultar Auth: ${listUsersError.message}` }),
        { status: 500 }
      )
    }

    let authUser = existingUsers.users.find(
      (u) => (u.email ?? "").trim().toLowerCase() === emailNormalizado
    )

    if (!authUser) {
      const { data: createdUser, error: createUserError } =
        await supabaseAdmin.auth.admin.createUser({
          email: emailNormalizado,
          password: senhaNormalizada,
          email_confirm: true
        })

      if (createUserError || !createdUser.user) {
        return new Response(
          JSON.stringify({
            success: false,
            message: createUserError?.message || "Falha ao criar usuário no Auth."
          }),
          { status: 500 }
        )
      }

      authUser = createdUser.user
    }

    const userId = authUser.id

    const { error: profileError } = await gpAdmin
      .from("users_profile")
      .upsert(
        {
          user_id: userId,
          full_name: cadastro.full_name ?? null,
          status: "active"
        },
        { onConflict: "user_id" }
      )

    if (profileError) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Erro ao garantir users_profile: ${profileError.message}`
        }),
        { status: 500 }
      )
    }

    const { error: ativacaoError } = await gpAdmin.rpc("fn_ativar_role_indicado", {
      p_user_id: userId
    })

    if (ativacaoError) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Erro ao ativar role: ${ativacaoError.message}`
        }),
        { status: 500 }
      )
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Primeiro acesso concluído com sucesso."
      }),
      { status: 200 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro interno no primeiro acesso."
    return new Response(
      JSON.stringify({
        success: false,
        message
      }),
      { status: 500 }
    )
  }
})