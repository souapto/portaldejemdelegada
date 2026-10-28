import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade, unidadeDaEscala } from "@/lib/unidade-escopo";

const grupoEnum = z.enum(["DEJEM", "DELEGADA"]);
const horaRe = /^\d{2}:\d{2}(:\d{2})?$/;

function decodeBase64(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",", 2)[1] : b64;
  const bin = atob(clean);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

export const listarCpps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ grupo: grupoEnum }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await comUnidade(
      supabaseAdmin
        .from("cpp_itens")
        .select("id, grupo, nome, hora_inicio, hora_fim, pdf_path, pdf_nome, tamanho_bytes, criado_em, atualizado_em"),
      escopo,
    )
      .eq("grupo", data.grupo)
      .order("hora_inicio", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { itens: rows ?? [] };
  });

export const criarCpp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        grupo: grupoEnum,
        nome: z.string().trim().min(1).max(80),
        hora_inicio: z.string().regex(horaRe, "Horário inválido"),
        hora_fim: z.string().regex(horaRe, "Horário inválido"),
        pdf_base64: z.string().min(10),
        pdf_nome: z.string().min(1).max(200),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const bytes = decodeBase64(data.pdf_base64);
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    const safeName = data.pdf_nome.replace(/[^A-Za-z0-9._-]+/g, "_");
    const storagePath = `${data.grupo.toLowerCase()}/${ts}_${rand}_${safeName}`;

    const { error: upErr } = await supabaseAdmin.storage
      .from("cpp_pdfs")
      .upload(storagePath, bytes, { contentType: "application/pdf", upsert: false });
    if (upErr) throw new Error(`Falha ao enviar PDF: ${upErr.message}`);

    const { data: row, error } = await supabaseAdmin
      .from("cpp_itens")
      .insert({
        grupo: data.grupo,
        nome: data.nome,
        hora_inicio: data.hora_inicio,
        hora_fim: data.hora_fim,
        pdf_path: storagePath,
        pdf_nome: data.pdf_nome,
        tamanho_bytes: bytes.byteLength,
        criado_por: context.userId,
        unidade_id: escopo.unidadeId,
      })
      .select("id")
      .maybeSingle();
    if (error) {
      await supabaseAdmin.storage.from("cpp_pdfs").remove([storagePath]);
      throw new Error(error.message);
    }

    const { data: ultimoLocal, error: ordemError } = await supabaseAdmin
      .from("cpp_locais")
      .select("ordem")
      .eq("unidade_id", escopo.unidadeId)
      .eq("grupo", data.grupo)
      .order("ordem", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (ordemError) {
      if (row?.id) await supabaseAdmin.from("cpp_itens").delete().eq("id", row.id);
      await supabaseAdmin.storage.from("cpp_pdfs").remove([storagePath]);
      throw new Error(`O documento não foi criado: ${ordemError.message}`);
    }

    const { error: localError } = await supabaseAdmin.from("cpp_locais").insert({
      grupo: data.grupo,
      nome: data.nome,
      ordem: (ultimoLocal?.ordem ?? 0) + 10,
      ativo: true,
      unidade_id: escopo.unidadeId,
    });

    if (localError?.code === "23505") {
      const { error: reativarError } = await supabaseAdmin
        .from("cpp_locais")
        .update({ ativo: true })
        .eq("unidade_id", escopo.unidadeId)
        .eq("grupo", data.grupo)
        .eq("nome", data.nome);
      if (reativarError) {
        if (row?.id) await supabaseAdmin.from("cpp_itens").delete().eq("id", row.id);
        await supabaseAdmin.storage.from("cpp_pdfs").remove([storagePath]);
        throw new Error(`O documento não foi criado: ${reativarError.message}`);
      }
    } else if (localError) {
      if (row?.id) await supabaseAdmin.from("cpp_itens").delete().eq("id", row.id);
      await supabaseAdmin.storage.from("cpp_pdfs").remove([storagePath]);
      throw new Error(`O documento não foi criado: ${localError.message}`);
    }

    return { id: row?.id, localCriado: !localError };
  });

export const atualizarCpp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        nome: z.string().trim().min(1).max(80),
        hora_inicio: z.string().regex(horaRe),
        hora_fim: z.string().regex(horaRe),
        pdf_base64: z.string().min(10).optional(),
        pdf_nome: z.string().min(1).max(200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: atual, error: e0 } = await comUnidade(
      supabaseAdmin.from("cpp_itens").select("pdf_path, grupo"),
      escopo,
    )
      .eq("id", data.id)
      .maybeSingle();
    if (e0) throw new Error(e0.message);
    if (!atual) throw new Error("Item não encontrado");

    const patch: {
      nome: string;
      hora_inicio: string;
      hora_fim: string;
      pdf_path?: string;
      pdf_nome?: string;
      tamanho_bytes?: number;
    } = {
      nome: data.nome,
      hora_inicio: data.hora_inicio,
      hora_fim: data.hora_fim,
    };

    let pathAntigoParaRemover: string | null = null;
    if (data.pdf_base64 && data.pdf_nome) {
      const bytes = decodeBase64(data.pdf_base64);
      const ts = Date.now();
      const rand = Math.random().toString(36).slice(2, 8);
      const safeName = data.pdf_nome.replace(/[^A-Za-z0-9._-]+/g, "_");
      const storagePath = `${atual.grupo.toLowerCase()}/${ts}_${rand}_${safeName}`;
      const { error: upErr } = await supabaseAdmin.storage
        .from("cpp_pdfs")
        .upload(storagePath, bytes, { contentType: "application/pdf", upsert: false });
      if (upErr) throw new Error(`Falha ao enviar PDF: ${upErr.message}`);
      patch.pdf_path = storagePath;
      patch.pdf_nome = data.pdf_nome;
      patch.tamanho_bytes = bytes.byteLength;
      pathAntigoParaRemover = atual.pdf_path;
    }

    const { error } = await comUnidade(
      supabaseAdmin.from("cpp_itens").update(patch),
      escopo,
    ).eq("id", data.id);
    if (error) throw new Error(error.message);

    if (pathAntigoParaRemover) {
      await supabaseAdmin.storage.from("cpp_pdfs").remove([pathAntigoParaRemover]);
    }
    return { ok: true };
  });

export const excluirCpp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: e1 } = await comUnidade(
      supabaseAdmin.from("cpp_itens").select("pdf_path"),
      escopo,
    )
      .eq("id", data.id)
      .maybeSingle();
    if (e1) throw new Error(e1.message);
    if (!row) throw new Error("Item não encontrado");
    await supabaseAdmin.storage.from("cpp_pdfs").remove([row.pdf_path]);
    const { error: e2 } = await comUnidade(
      supabaseAdmin.from("cpp_itens").delete(),
      escopo,
    ).eq("id", data.id);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

export const obterCppPdfUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await comUnidade(
      supabaseAdmin.from("cpp_itens").select("pdf_path, pdf_nome"),
      escopo,
    )
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Item não encontrado");
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("cpp_pdfs")
      .createSignedUrl(row.pdf_path, 600);
    if (sErr) throw new Error(sErr.message);
    return { url: signed.signedUrl, nome: row.pdf_nome ?? "cpp.pdf" };
  });

// Endpoints públicos usados no formulário do policial — sem exigir login.
// Retornam apenas metadados seguros; PDFs vêm via URL assinada com expiração.
export const listarCppsPublico = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ grupo: grupoEnum, numero_escala: z.string().trim().max(60).optional(), unidade_slug: z.string().optional() })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { data: rows, error } = await supabaseAdmin
      .from("cpp_itens")
      .select("id, nome, hora_inicio, hora_fim, tamanho_bytes")
      .eq("unidade_id", unidadeId)
      .eq("grupo", data.grupo)
      .order("hora_inicio", { ascending: true })
      .order("nome", { ascending: true });
    if (error) throw new Error(error.message);
    return { itens: rows ?? [] };
  });

export const obterCppPdfUrlPublico = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), unidade_slug: z.string().optional() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("cpp_itens")
      .select("pdf_path, pdf_nome")
      .eq("id", data.id).eq("unidade_id", await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug))
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Item não encontrado");
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("cpp_pdfs")
      .createSignedUrl(row.pdf_path, 600);
    if (sErr) throw new Error(sErr.message);
    return { url: signed.signedUrl, nome: row.pdf_nome ?? "cpp.pdf" };
  });
