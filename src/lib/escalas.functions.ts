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
      .select("id, codigo, tipo, nome_arquivo, storage_path, tamanho_bytes, enviado_em", { count: "exact" })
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

    // Normaliza — colapsa múltiplos espaços/quebras
    const norm = text.replace(/\r/g, "\n");
    const lines = norm.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

    // Regex de RE PMESP: 5 a 7 dígitos + "-" + 1 dígito, ex: 250044-2
    const reRe = /(\d{5,7}-[A-Z0-9])/;
    // Regex de OPM (aparece após o nome), ex: 7.BPM/I 3.CIA PM, 7ºBPM/I - 3ª CIA PM
    const opmRe = /(\d+\.?º?\s?\.?BPM[^\s].*?(?:CIA PM|CIA|BPM\/[A-Z]))|(\d+\.CIA PM)/i;

    type Item = { posto_graduacao: string; re: string; nome: string; opm?: string };
    const policiais: Item[] = [];
    const seen = new Set<string>();

    // Encontra bloco entre cabeçalho da tabela ("Nº Posto") e "Quantidade:"
    const startIdx = lines.findIndex((l) => /Posto\s*\/?\s*Gradua/i.test(l));
    const endIdx = lines.findIndex((l, i) => i > startIdx && /^Quantidade\s*:/i.test(l));
    const range = startIdx >= 0
      ? lines.slice(startIdx + 1, endIdx > startIdx ? endIdx : lines.length)
      : lines;

    for (const line of range) {
      const m = line.match(reRe);
      if (!m) continue;
      const re = m[1];
      const before = line.slice(0, m.index!).trim();
      const after = line.slice(m.index! + re.length).trim();

      // Antes do RE: começa com o número da ordem (opcional) + Posto/Graduação
      const posto = before.replace(/^\d+\s+/, "").trim();
      if (!posto) continue;

      // Depois do RE: Nome ... OPM ... Horas
      let nome = after;
      let opm = "";
      const opmMatch = after.match(opmRe);
      if (opmMatch && opmMatch.index !== undefined) {
        nome = after.slice(0, opmMatch.index).trim();
        opm = after.slice(opmMatch.index).replace(/\s+\d{1,2}:\d{2}.*$/, "").trim();
      } else {
        // fallback: remove hora final e último token se parecer sigla
        nome = nome.replace(/\s+\d{1,2}:\d{2}.*$/, "").trim();
      }
      // Se o "nome" ainda tiver OPM colado no final sem match, tenta cortar em " 7." ou similar
      nome = nome.replace(/\s+\d+\.\s?BPM.*$/i, "").trim();

      if (!nome || nome.length < 3) continue;
      const key = `${re}|${nome.toUpperCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      policiais.push({ posto_graduacao: posto, re, nome, opm: opm || undefined });
    }

    // Comandante da Escala: pega bloco após esse rótulo e primeira linha com RE
    let comandante: { posto_graduacao: string; re: string; nome: string } | null = null;
    const cmdIdx = lines.findIndex((l) => /Comandante\s+da\s+Escala/i.test(l));
    if (cmdIdx >= 0) {
      for (let i = cmdIdx + 1; i < Math.min(cmdIdx + 6, lines.length); i++) {
        const m = lines[i].match(reRe);
        if (!m) continue;
        const re = m[1];
        const before = lines[i].slice(0, m.index!).trim();
        const after = lines[i].slice(m.index! + re.length).trim();
        const posto = before.replace(/^\d+\s+/, "").trim();
        const nome = after.replace(/\s+\d{1,2}\/\d{1,2}\/\d{2,4}.*$/, "").trim();
        if (posto && nome) {
          comandante = { posto_graduacao: posto, re, nome };
        }
        break;
      }
    }

    return { policiais, comandante };
  });

