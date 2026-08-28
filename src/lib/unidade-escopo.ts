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

  return {
    unidadeId: (perfil as { unidade_id?: number } | null)?.unidade_id ?? 1,
    superAdmin,
  };
}

/** Aplica o filtro de unidade a uma query, exceto para super administradores. */
export function comUnidade<T>(query: T, escopo: EscopoUnidade, coluna = "unidade_id"): T {
  if (escopo.superAdmin) return query;
  return (query as unknown as { eq: (col: string, val: unknown) => T }).eq(
    coluna,
    escopo.unidadeId,
  );
}

/**
 * Resolve a unidade a partir do ID (número) da escala.
 * A unidade nunca vem do cliente — é sempre derivada da escala cadastrada.
 */
export async function unidadeDaEscala(numeroEscala: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("escalas")
    .select("unidade_id")
    .eq("codigo", numeroEscala)
    .order("enviado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { unidade_id?: number } | null)?.unidade_id ?? 1;
}
