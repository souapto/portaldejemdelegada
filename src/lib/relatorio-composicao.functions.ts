import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function autorizar(context: { supabase: typeof import("@/integrations/supabase/client").supabase; userId: string }) {
  const [{ data: admin, error: adminError }, { data: superAdmin, error: superError }, { data: perfil, error: profileError }] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "administrador" }),
    context.supabase.rpc("is_super_admin", { _user_id: context.userId }),
    context.supabase.from("profiles").select("unidade_id").eq("id", context.userId).single(),
  ]);
  if (adminError || superError || profileError || (!admin && !superAdmin) || !perfil) throw new Error("Acesso negado.");
  return { unidadeId: perfil.unidade_id, superAdmin: !!superAdmin };
}

const prepararSchema = z.object({ relatorioId: z.string().uuid(), nome: z.string().min(1).max(200), pdf_base64: z.string().min(50).max(14_000_000) });
export const prepararEscalaRelatorio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => prepararSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await autorizar(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { conferirIdEscala } = await import("@/lib/relatorio-composicao.server");
    const { data: rel } = await supabaseAdmin.from("relatorios").select("numero_escala,unidade_id").eq("id", data.relatorioId).single();
    if (!rel || (!escopo.superAdmin && rel.unidade_id !== escopo.unidadeId)) throw new Error("Relatório não encontrado ou acesso negado.");
    const bytes = Uint8Array.from(atob(data.pdf_base64), (c) => c.charCodeAt(0));
    await conferirIdEscala(bytes, data.nome, rel.numero_escala ?? "");
    const path = `complementos/${rel.unidade_id}/${data.relatorioId}/${crypto.randomUUID()}.pdf`;
    const { error } = await supabaseAdmin.storage.from("escalas").upload(path, bytes, { contentType: "application/pdf" });
    if (error) throw new Error("Não foi possível enviar a escala.");
    const { data: signed, error: signedError } = await supabaseAdmin.storage.from("escalas").createSignedUrl(path, 300);
    if (signedError || !signed) throw new Error("Não foi possível abrir a prévia da escala.");
    return { path, nome: data.nome, url: signed.signedUrl, codigo: rel.numero_escala };
  });

export const confirmarEscalaRelatorio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid(), path: z.string().max(400), nome: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await autorizar(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { completarRelatorioComEscala, conferirIdEscala, baixarPdfPrivado } = await import("@/lib/relatorio-composicao.server");
    const { data: rel } = await supabaseAdmin.from("relatorios").select("numero_escala,unidade_id,tipo_servico,dejem_subtipo").eq("id", data.relatorioId).single();
    if (!rel || (!escopo.superAdmin && rel.unidade_id !== escopo.unidadeId)) throw new Error("Relatório não encontrado ou acesso negado.");
    const prefix = `complementos/${rel.unidade_id}/${data.relatorioId}/`;
    if (!data.path.startsWith(prefix) || !/^[0-9a-f-]{36}\.pdf$/.test(data.path.slice(prefix.length))) throw new Error("Anexo inválido.");
    const bytes = await baixarPdfPrivado("escalas", data.path);
    await conferirIdEscala(bytes, data.nome, rel.numero_escala ?? "");
    const { data: grupos } = await supabaseAdmin.from("escala_grupos").select("id,nome").eq("unidade_id", rel.unidade_id).eq("ativo", true).eq("nome", rel.dejem_subtipo ?? "");
    const { data: existente } = await supabaseAdmin.from("escalas").select("id").eq("storage_path", data.path).eq("unidade_id", rel.unidade_id).maybeSingle();
    let escalaId = existente?.id;
    if (!escalaId) {
      const { data: escala, error } = await supabaseAdmin.from("escalas").insert({ codigo: rel.numero_escala ?? "", unidade_id: rel.unidade_id, tipo: rel.tipo_servico, grupo_id: grupos?.length === 1 ? grupos[0].id : null, nome_arquivo: data.nome, storage_path: data.path, tamanho_bytes: bytes.length, enviado_por: context.userId }).select("id").single();
      if (error || !escala) throw new Error("Não foi possível cadastrar a escala.");
      escalaId = escala.id;
    }
    const { pickEscalaMaisRecente, situacaoEnvio } = await import("@/lib/escala-versoes");
    const { data: versoes } = await supabaseAdmin.from("escalas").select("id,nome_arquivo,enviado_em").eq("codigo", rel.numero_escala ?? "").eq("unidade_id", rel.unidade_id);
    const vigente = pickEscalaMaisRecente(versoes);
    if (!vigente || vigente.id !== escalaId) throw new Error("Arquivo arquivado como versão anterior. Use a versão vigente da escala para completar o relatório.");
    const resultado = await completarRelatorioComEscala(data.relatorioId, escalaId, context.userId, escopo.unidadeId, escopo.superAdmin);
    return { ...resultado, situacao: situacaoEnvio(versoes ?? [], escalaId).situacao };
  });

export const completarComEscalaCadastrada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid(), escalaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await autorizar(context);
    const { completarRelatorioComEscala } = await import("@/lib/relatorio-composicao.server");
    return completarRelatorioComEscala(data.relatorioId, data.escalaId, context.userId, escopo.unidadeId, escopo.superAdmin);
  });

export const listarPendentesDaEscala = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ escalaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await autorizar(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { situacaoEscalaRelatorio } = await import("@/lib/relatorio-composicao.server");
    const { data: escala } = await supabaseAdmin.from("escalas").select("codigo,unidade_id").eq("id", data.escalaId).single();
    if (!escala || (!escopo.superAdmin && escala.unidade_id !== escopo.unidadeId)) throw new Error("Acesso negado.");
    const { data: rels, error } = await supabaseAdmin.from("relatorios").select("id,codigo_relatorio,escala_incluida,pdf_atual_path").eq("unidade_id", escala.unidade_id).eq("numero_escala", escala.codigo).or("escala_incluida.is.null,escala_incluida.eq.false");
    if (error) throw new Error("Não foi possível conferir relatórios pendentes.");
    const pendentes: { id: string; codigo_relatorio: string }[] = [];
    for (const rel of rels ?? []) if (await situacaoEscalaRelatorio(rel) === false) pendentes.push({ id: rel.id, codigo_relatorio: rel.codigo_relatorio });
    return { pendentes, codigo: escala.codigo };
  });