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
  // Aceita separadores _, -, espaço e outras variações; procura pelo primeiro
  // bloco de 6-8 dígitos (ID da escala) precedido por qualquer coisa.
  const m1 = base.match(/^[^_\-\s]*[_\-\s]+(\d{6,8})(?:[_\-\s]|$)/);
  if (m1) return m1[1];
  // Fallback: primeiro número de 6-8 dígitos no nome.
  const m2 = base.match(/(?<![\d])(\d{6,8})(?![\d])/);
  return m2 ? m2[1] : null;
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

    // Estratégia unificada, ancorada em cada RE (NNNNNN-X).
    // Para cada RE encontrado:
    //   - olha para trás procurando POSTO PM (últimos ~80 caracteres);
    //   - olha para frente até o próximo marcador de fim de linha
    //     (contador de horas "HH:MMN", "Quantidade", "Comandante" ou outro RE);
    //   - separa NOME (tokens só com letras) de OPM (demais tokens),
    //     tolerando OPMs sem "BPM" (ex.: "CPI-7 DIV OP").
    const anchors = [...raw.matchAll(/(\d{5,7}-[A-Z0-9])/g)];
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const re = a[1];
      if (seen.has(re)) continue;
      const idx = a.index ?? 0;

      const before = raw.slice(Math.max(0, idx - 80), idx);
      const postoMatch = before.match(
        /([A-ZÃÇÕÉÊÁÍÚÀÂÔ][A-ZÃÇÕÉÊÁÍÚÀÂÔ.° ]{1,30}?\s?PM)\s*$/,
      );
      if (!postoMatch) continue;
      const posto = postoMatch[1].replace(/^\d+\s*[°º.]?\s+/, "").trim();

      const startAfter = idx + re.length;
      const next = anchors[i + 1];
      const upperBound = next ? (next.index ?? raw.length) : raw.length;
      let after = raw.slice(startAfter, upperBound);

      // Marca fim da linha: contador de horas do tipo " 08:001 ", "Quantidade" ou "Comandante".
      const endMatch = after.match(/\s+\d{1,2}:\d{2}\d+(?:\s|$)|\s+Quantidade|\s+Comandante/);
      if (endMatch && endMatch.index !== undefined) {
        after = after.slice(0, endMatch.index);
      }

      const tokens = after.trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) continue;

      const nameTokens: string[] = [];
      const opmTokens: string[] = [];
      const isNameToken = (t: string) => /^[A-ZÃÇÕÉÊÁÍÚÀÂÔ'`´]+$/.test(t);
      let hitOpm = false;
      for (const t of tokens) {
        if (!hitOpm && isNameToken(t)) nameTokens.push(t);
        else { hitOpm = true; opmTokens.push(t); }
      }
      const nome = nameTokens.join(" ").trim();
      const opm = opmTokens.join(" ").trim();
      if (nome.length < 3) continue;

      seen.add(re);
      policiais.push({ posto_graduacao: posto, re, nome, opm: opm || undefined });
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

