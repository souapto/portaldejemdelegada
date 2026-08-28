import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

const configuracaoSchema = z.object({
  nome_portal: z.string().trim().min(1).max(120),
  nome_unidade_curto: z.string().trim().min(1).max(60),
  nome_unidade_longo: z.string().trim().min(1).max(200),
  subtitulo: z.string().trim().min(1).max(200),
  descricao: z.string().trim().min(1).max(500),
  cor_principal: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor deve estar no formato #RRGGBB"),
  rodape: z.string().trim().min(1).max(300),
  email_contato: z.string().email().max(120).optional().nullable(),
  // Aceita URL comum ou data URL base64 (imagens até ~500 KB viram ~700 mil caracteres).
  logo_url: z.string().max(2_000_000).optional().nullable(),
  favicon_url: z.string().max(2_000_000).optional().nullable(),
});

const uploadSchema = z.object({
  dataUrl: z
    .string()
    .min(10)
    .max(2_000_000)
    .refine((v) => /^data:image\/[a-z0-9.+-]+;base64,/i.test(v), "Formato de imagem inválido."),
  tipo: z.enum(["logo", "favicon"]),
});

export type ConfiguracaoUnidade = Database["public"]["Tables"]["configuracao_unidade"]["Row"];

/** Garante que o usuário é administrador e devolve a unidade dele. */
async function assertAdmin(userId: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrador")
    .maybeSingle();
  if (error) throw new Error(`Falha ao verificar permissão: ${error.message}`);
  if (!data) throw new Error("Acesso negado");

  const { data: perfil } = await supabaseAdmin
    .from("profiles")
    .select("unidade_id")
    .eq("id", userId)
    .maybeSingle();
  return (perfil as { unidade_id?: number } | null)?.unidade_id ?? 1;
}

// Leitura pública: usada em login, consulta de protocolo, SSR e head().
// Aceita { slug } ou { id }; sem parâmetros devolve a unidade 1 (padrão).
export const getConfiguracaoUnidade = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z
      .object({
        slug: z.string().trim().min(1).max(40).optional(),
        id: z.coerce.number().int().positive().optional(),
      })
      .optional()
      .parse(input ?? undefined),
  )
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env["SUPABASE_URL"]!;
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;

    const supabasePublic = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
            h.delete("Authorization");
          }
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    const base = () => supabasePublic.from("configuracao_unidade").select("*");

    // 1) slug informado
    if (data?.slug) {
      const { data: porSlug } = await base().eq("slug", data.slug).eq("ativo", true).maybeSingle();
      if (porSlug) return porSlug;
    }
    // 2) id informado
    if (data?.id) {
      const { data: porId } = await base().eq("id", data.id).eq("ativo", true).maybeSingle();
      if (porId) return porId;
    }
    // 3) padrão
    const { data: padrao, error } = await base().eq("id", 1).maybeSingle();
    if (error) throw new Error(error.message);
    return padrao;
  });


/** Configuração da unidade do administrador logado (painel administrativo). */
export const getMinhaUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const unidadeId = await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("configuracao_unidade")
      .select("*")
      .eq("id", unidadeId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { unidade: data, unidade_id: unidadeId };
  });

/** Lista todas as unidades — exclusivo para super administradores. */
export const listarUnidades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdminUnidade } = await import("@/lib/unidade-escopo");
    const escopo = await assertAdminUnidade(context.userId);
    if (!escopo.superAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("configuracao_unidade")
      .select("id, nome_portal, nome_unidade_curto, nome_unidade_longo, slug, ativo, atualizado_em")
      .order("id", { ascending: true });
    if (error) throw new Error(error.message);
    return { unidades: data ?? [], superAdmin: true };
  });

/** Cria uma nova unidade (batalhão) — exclusivo para super administradores. */
export const criarUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        nome_unidade_curto: z.string().trim().min(1).max(60),
        nome_unidade_longo: z.string().trim().min(1).max(200),
        slug: z
          .string()
          .trim()
          .min(2)
          .max(40)
          .regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e hífen"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertAdminUnidade } = await import("@/lib/unidade-escopo");
    const escopo = await assertAdminUnidade(context.userId);
    if (!escopo.superAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("configuracao_unidade")
      .insert({
        nome_portal: "Portal DEJEM/Delegada",
        nome_unidade_curto: data.nome_unidade_curto,
        nome_unidade_longo: data.nome_unidade_longo,
        subtitulo: "Sistema de Relatórios de Serviço",
        descricao: `Sistema institucional de relatórios de serviço do ${data.nome_unidade_curto}.`,
        cor_principal: "#1e3a5f",
        rodape: data.nome_unidade_longo,
        slug: data.slug,
        ativo: true,
      })
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { id: row?.id ?? null };
  });

/** Ativa/desativa uma unidade — exclusivo para super administradores. */
export const alternarUnidadeAtiva = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.number().int().positive(), ativo: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertAdminUnidade } = await import("@/lib/unidade-escopo");
    const escopo = await assertAdminUnidade(context.userId);
    if (!escopo.superAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("configuracao_unidade")
      .update({ ativo: data.ativo })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateConfiguracaoUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => configuracaoSchema.parse(input))
  .handler(async ({ data, context }) => {
    const unidadeId = await assertAdmin(context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("configuracao_unidade")
      .update({ ...data, atualizado_em: new Date().toISOString() })
      .eq("id", unidadeId);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const uploadArquivoUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ file: fileSchema, tipo: z.enum(["logo", "favicon"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const unidadeId = await assertAdmin(context.userId);

    const ext = data.file.name.split(".").pop()?.toLowerCase() ?? "png";
    const allowed = ["png", "jpg", "jpeg", "svg", "webp", "ico"];
    if (!allowed.includes(ext)) {
      throw new Error("Formato não suportado. Use PNG, JPG, SVG, WEBP ou ICO.");
    }

    const maxBytes = 500 * 1024; // 500 KB
    const arrayBuffer = await data.file.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) {
      throw new Error("Imagem muito grande. Escolha uma imagem de até 500 KB.");
    }

    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const mime = data.file.type || `image/${ext === "svg" ? "svg+xml" : ext}`;
    const dataUrl = `data:${mime};base64,${base64}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const update: Partial<ConfiguracaoUnidade> =
      data.tipo === "logo" ? { logo_url: dataUrl } : { favicon_url: dataUrl };

    const { error } = await supabaseAdmin
      .from("configuracao_unidade")
      .update(update)
      .eq("id", unidadeId);

    if (error) throw new Error(error.message);
    return { url: dataUrl };
  });
