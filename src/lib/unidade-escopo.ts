/**
 * Escopo de unidade (multi-batalhão).
 *
 * Todas as consultas administrativas usam o cliente de serviço (que ignora RLS),
 * então o isolamento entre unidades é aplicado explicitamente aqui.
 */

export type EscopoUnidade = {
  unidadeId: number;
  superAdmin: boolean;
};

/** Verifica se o usuário é administrador e devolve o escopo de unidade dele. */
export async function assertAdminUnidade(userId: string): Promise<EscopoUnidade> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: role, error }, { data: superRow }, { data: perfil }] = await Promise.all([
    supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "administrador")
      .maybeSingle(),
    supabaseAdmin.from("super_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    supabaseAdmin.from("profiles").select("unidade_id").eq("id", userId).maybeSingle(),
  ]);

  if (error) throw new Error(`Falha ao verificar permissão: ${error.message}`);
  const superAdmin = !!superRow;
  if (!role && !superAdmin) throw new Error("Acesso negado");
  if (!perfil?.unidade_id) throw new Error("Administrador sem unidade vinculada.");

  return {
    unidadeId: perfil.unidade_id,
    superAdmin,
  };
}

/**
 * Aplica o filtro de unidade a uma query. Vale também para super administradores:
 * o painel sempre mostra apenas o batalhão da conta, para não misturar unidades.
 */
export function comUnidade<T>(query: T, escopo: EscopoUnidade, coluna = "unidade_id"): T {
  return (query as unknown as { eq: (col: string, val: unknown) => T }).eq(
    coluna,
    escopo.unidadeId,
  );
}

/**
 * Resolve a unidade a partir do ID (número) da escala.
 * A unidade nunca vem do cliente — é sempre derivada da escala cadastrada.
 */
export async function resolverUnidadePublica(slug?: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let q = supabaseAdmin.from("configuracao_unidade").select("id").eq("ativo", true);
  q = slug ? q.eq("slug", slug) : q.eq("id", 1);
  const { data, error } = await q.maybeSingle();
  if (error || !data) throw new Error("Unidade não encontrada ou inativa. Abra o link correto do seu batalhão.");
  return data.id;
}

export async function unidadeDaEscala(numeroEscala: string, slug?: string): Promise<number> {
  if (slug) return resolverUnidadePublica(slug);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("escalas")
    .select("unidade_id")
    .eq("codigo", numeroEscala);
  if (error) throw new Error(error.message);
  const ids = [...new Set((data ?? []).map((e) => e.unidade_id))];
  if (ids.length !== 1) throw new Error("Abra o link do seu batalhão para identificar esta escala.");
  const id = ids[0];
  if (id === undefined) throw new Error("Unidade não identificada.");
  return id;
}
