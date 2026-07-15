import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Extrai o "código" da escala a partir do nome do arquivo.
 * Padrão esperado:
 *   DEJEM:    01JUL26_8585337_DAS 11H00 ÀS 19H00.pdf
 *   DELEGADA: 01JUL26_8581106_DAS 04H55 ÀS 12H55 BTL - OPERAÇÕES.pdf
 *   Atualizações: mesmo padrão com sufixo numérico ex: "... OPERAÇÕES 1.pdf"
 *
 * O código é o número entre os dois primeiros "_".
 */
export function parseCodigoDoNomeArquivo(nome: string): string | null {
  // remove extensão
  const base = nome.replace(/\.(pdf|PDF)$/, "");
  const m = base.match(/^[^_]+_(\d+)_/);
  return m ? m[1] : null;
}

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

// ============ ADMIN: listar escalas ============
export const listEscalasAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        search: z.string().trim().max(200).optional().default(""),
        page: z.number().int().min(1).optional().default(1),
        pageSize: z.number().int().min(1).max(200).optional().default(50),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("escalas")
      .select("id, codigo, tipo, grupo_id, nome_arquivo, storage_path, tamanho_bytes, enviado_em, grupo:escala_grupos(id, nome)", { count: "exact" })
      .order("enviado_em", { ascending: false });
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ").trim();
      if (s) q = q.or(`codigo.ilike.%${s}%,nome_arquivo.ilike.%${s}%`);
    }
    const from = (data.page - 1) * data.pageSize;
    q = q.range(from, from + data.pageSize - 1);
    const { data: rows, error, count } = await q;
    if (error) throw new Error(error.message);
    return { escalas: rows ?? [], total: count ?? 0, page: data.page, pageSize: data.pageSize };
  });

// ============ ADMIN: registrar upload (metadados) ============
// O arquivo em si é enviado pelo cliente autenticado direto no bucket (RLS permite admin).
export const registrarEscalaUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        nome_arquivo: z.string().min(3).max(300),
        storage_path: z.string().min(3).max(400),
        tamanho_bytes: z.number().int().nonnegative().optional(),
        tipo: z.enum(["DEJEM", "DELEGADA"]).optional(),
        grupo_id: z.string().uuid().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const codigo = parseCodigoDoNomeArquivo(data.nome_arquivo);
    if (!codigo) {
      throw new Error(
        `Nome de arquivo fora do padrão. Esperado algo como "01JUL26_8585337_DAS...".`,
      );
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("escalas")
      .insert({
        codigo,
        tipo: data.tipo ?? null,
        grupo_id: data.grupo_id ?? null,
        nome_arquivo: data.nome_arquivo,
        storage_path: data.storage_path,
        tamanho_bytes: data.tamanho_bytes ?? null,
        enviado_por: context.userId,
      })
      .select("id, codigo, nome_arquivo, storage_path, enviado_em")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { escala: row };
  });

// ============ ADMIN: excluir escala ============
export const excluirEscalaAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: e1 } = await supabaseAdmin
      .from("escalas")
      .select("storage_path")
      .eq("id", data.id)
      .maybeSingle();
    if (e1) throw new Error(e1.message);
    if (!row) throw new Error("Escala não encontrada");
    // remove do storage (não falha se já não existir)
    await supabaseAdmin.storage.from("escalas").remove([row.storage_path]);
    const { error: e2 } = await supabaseAdmin.from("escalas").delete().eq("id", data.id);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

// ============ PÚBLICO: buscar a escala mais recente por código ============
// Sem middleware de auth — usado no formulário público de novo relatório.
export const buscarEscalaPorCodigo = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50) }).parse(input),
  )
  .handler(async ({ data }) => {
    // sanitiza — deixa só dígitos e letras
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) throw new Error("Informe um ID válido.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("escalas")
      .select("nome_arquivo, storage_path, enviado_em")
      .eq("codigo", codigo)
      .order("enviado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) {
      throw new Error(
        "Escala não encontrada para este ID. Verifique com o coordenador se ela já foi disponibilizada.",
      );
    }
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("escalas")
      .createSignedUrl(row.storage_path, 300, { download: row.nome_arquivo });
    if (sErr) throw new Error(sErr.message);
    return {
      nome_arquivo: row.nome_arquivo,
      enviado_em: row.enviado_em,
      signed_url: signed.signedUrl,
    };
  });

// ============ PÚBLICO: extrair policiais da escala (PDF) ============
export const extrairPoliciaisDaEscala = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50) }).parse(input),
  )
  .handler(async ({ data }) => {
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) throw new Error("Informe um ID válido.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("escalas")
      .select("storage_path")
      .eq("codigo", codigo)
      .order("enviado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) {
      return { policiais: [], comandante: null as null | { posto_graduacao: string; re: string; nome: string } };
    }

    const { data: fileData, error: dlErr } = await supabaseAdmin.storage
      .from("escalas")
      .download(row.storage_path);
    if (dlErr || !fileData) {
      return { policiais: [], comandante: null };
    }
    const buffer = new Uint8Array(await fileData.arrayBuffer());

    let text = "";
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(buffer);
      const { text: pageTexts } = await extractText(pdf, { mergePages: true });
      text = Array.isArray(pageTexts) ? pageTexts.join("\n") : String(pageTexts ?? "");
    } catch (e) {
      console.error("Falha ao extrair texto da escala", e);
      return { policiais: [], comandante: null };
    }

    // O unpdf devolve o texto sem preservar colunas — vira uma única linha grande
    // com os campos "quebrados" na ordem visual do PDF (títulos e valores misturados).
    // Por isso o parser é global (regex sobre a string toda), não linha-a-linha.
    const raw = text.replace(/\s+/g, " ");

    type Item = { posto_graduacao: string; re: string; nome: string; opm?: string };
    const policiais: Item[] = [];
    const seen = new Set<string>();

    // ---- Estratégia 1 (padrão completo com OPM + delimitador) ----
    // Cada linha da tabela vira o padrão:
    //   [nº opcional] POSTO_PM  RE(99999-X)  NOME_MAIÚSCULAS  OPM(N.BPM/X ...)  HH:MM|Quantidade|...
    const rowRe =
      /((?:\d+\s*[°º.]?\s*)?(?:[A-ZÃÇÕÉÊÁÍÚÀÂÔ][A-ZÃÇÕÉÊÁÍÚÀÂÔ.° ]*?)\s?PM)\s+(\d{5,7}-[A-Z0-9])\s+([A-ZÃÇÕÉÊÁÍÚÀÂÔ' ]+?)\s+(\d+\.?º?\s?BPM(?:\/[A-Z])?(?:\s+[A-Z0-9º.ª\/]+(?:\s+[A-Z0-9º.ª\/]+)*?)?)\s*(?=\d{1,2}:\d{2}|Quantidade|Comandante|$)/g;

    let m: RegExpExecArray | null;
    while ((m = rowRe.exec(raw)) !== null) {
      const posto = m[1].replace(/^\d+\s*[°º.]?\s+/, "").trim();
      const re = m[2];
      const nome = m[3].replace(/\s+/g, " ").trim();
      const opm = m[4].trim();
      if (!posto || !nome || nome.length < 3) continue;
      if (seen.has(re)) continue;
      seen.add(re);
      policiais.push({ posto_graduacao: posto, re, nome, opm: opm || undefined });
    }

    // ---- Estratégia 2 (fallback ancorado no RE) ----
    // Se o padrão completo não achou nada (ex.: escala com 1 policial só e
    // OPM sem separador de horário logo após), buscamos cada RE e inferimos
    // POSTO antes e NOME depois, com regras mais tolerantes.
    if (policiais.length === 0) {
      const reAnchor = /(\d{5,7}-[A-Z0-9])/g;
      let a: RegExpExecArray | null;
      while ((a = reAnchor.exec(raw)) !== null) {
        const re = a[1];
        if (seen.has(re)) continue;
        // Olha para trás: última ocorrência de "<PALAVRAS_MAIÚSCULAS> PM"
        // dentro dos ~80 caracteres anteriores.
        const before = raw.slice(Math.max(0, a.index - 80), a.index);
        const postoMatch = before.match(
          /([A-ZÃÇÕÉÊÁÍÚÀÂÔ][A-ZÃÇÕÉÊÁÍÚÀÂÔ.° ]{1,30}?\s?PM)\s*$/,
        );
        if (!postoMatch) continue;
        const posto = postoMatch[1].replace(/^\d+\s*[°º.]?\s+/, "").trim();

        // Olha para frente: nome em maiúsculas até encontrar
        // um marcador (dígitos, "Quantidade", "Comandante" ou outro RE).
        const after = raw.slice(a.index + re.length);
        const nomeMatch = after.match(
          /^\s+([A-ZÃÇÕÉÊÁÍÚÀÂÔ][A-ZÃÇÕÉÊÁÍÚÀÂÔ' ]{2,80}?)(?=\s+(?:\d|Quantidade|Comandante|Nome|Posto|RE|Data|Assinatura|$))/,
        );
        if (!nomeMatch) continue;
        const nome = nomeMatch[1].replace(/\s+/g, " ").trim();
        if (nome.length < 3) continue;

        // Tenta extrair OPM logo após o nome.
        const rest = after.slice(nomeMatch[0].length);
        const opmMatch = rest.match(/^\s+(\d+\.?º?\s?BPM(?:\/[A-Z])?(?:\s+[A-Z0-9º.ª\/]+){0,4})/);
        const opm = opmMatch ? opmMatch[1].trim() : undefined;

        seen.add(re);
        policiais.push({ posto_graduacao: posto, re, nome, opm });
      }
    }

    // Comandante da Escala: no PDF aparece uma segunda ocorrência do mesmo policial.
    // Reaproveitamos o primeiro policial da tabela como comandante — padrão nas
    // escalas DEJEM/Delegada (CABO/SGT no topo comanda a equipe).
    const comandante = policiais[0]
      ? {
          posto_graduacao: policiais[0].posto_graduacao,
          re: policiais[0].re,
          nome: policiais[0].nome,
        }
      : null;

    console.log(
      `[extrairPoliciaisDaEscala] codigo=${codigo} textLen=${raw.length} policiais=${policiais.length}`,
    );

    return { policiais, comandante };
  });

