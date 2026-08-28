import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const bootstrapSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(8).max(72),
  nome: z.string().trim().min(1).max(120),
  re: z.string().trim().min(1).max(20),
  posto_graduacao: z.string().trim().min(1).max(40),
  nome_unidade_curto: z.string().trim().min(1).max(60),
  nome_unidade_longo: z.string().trim().min(1).max(200),
});

export const verificarPrecisaBootstrap = createServerFn({ method: "GET" }).handler(async () => {
  // A verificação de bootstrap precisa enxergar a existência de admins
  // independentemente do chamador. Usamos o cliente de serviço apenas
  // para contar papéis administrativos e retornar um booleano.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("role", "administrador");

  if (error) throw new Error(error.message);
  return { precisa: count === 0 };
});

export const executarBootstrap = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bootstrapSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Garante que ainda não existe nenhum admin (evita reexecução).
    const { count, error: countErr } = await supabaseAdmin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "administrador");
    if (countErr) throw new Error(countErr.message);
    if (count && count > 0) throw new Error("Bootstrap já foi realizado. Use a tela de administradores.");

    const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: {
        nome: data.nome,
        re: data.re,
        posto_graduacao: data.posto_graduacao,
        unidade: data.nome_unidade_curto,
      },
    });
    if (cErr || !created?.user) throw new Error(cErr?.message ?? "Falha ao criar administrador");
    const newId = created.user.id;

    await supabaseAdmin.from("profiles").upsert({
      id: newId,
      unidade_id: 1,
      nome: data.nome,
      re: data.re,
      posto_graduacao: data.posto_graduacao,
      unidade: data.nome_unidade_curto,
      perfil: "administrador",
    });

    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: newId, role: "administrador" }, { onConflict: "user_id,role" });

    // O primeiro administrador da instância também é super administrador.
    await supabaseAdmin
      .from("super_admins")
      .upsert({ user_id: newId }, { onConflict: "user_id" });

    await supabaseAdmin
      .from("configuracao_unidade")
      .update({
        nome_unidade_curto: data.nome_unidade_curto,
        nome_unidade_longo: data.nome_unidade_longo,
        rodape: data.nome_unidade_longo,
      })
      .eq("id", 1);

    return { ok: true, user_id: newId };
  });
