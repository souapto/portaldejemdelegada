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
  logo_url: z.string().max(500).optional().nullable(),
  favicon_url: z.string().max(500).optional().nullable(),
});

const fileSchema = z.instanceof(File);

export type ConfiguracaoUnidade = Database["public"]["Tables"]["configuracao_unidade"]["Row"];

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "administrador")
    .maybeSingle();
  if (error) throw new Error(`Falha ao verificar permissão: ${error.message}`);
  if (!data) throw new Error("Acesso negado");
}

// Leitura pública: usada em login, consulta de protocolo, SSR e head().
export const getConfiguracaoUnidade = createServerFn({ method: "GET" }).handler(async () => {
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

  const { data, error } = await supabasePublic
    .from("configuracao_unidade")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
});

export const updateConfiguracaoUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => configuracaoSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("configuracao_unidade")
      .upsert(
        {
          id: 1,
          ...data,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "id" },
      );

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const uploadArquivoUnidade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ file: fileSchema, tipo: z.enum(["logo", "favicon"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);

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
      .eq("id", 1);

    if (error) throw new Error(error.message);
    return { url: dataUrl };
  });
