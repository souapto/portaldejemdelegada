import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pickEscalaMaisRecente, resumoSubstituicao, primeiraVersao } from "@/lib/escala-versoes";
export { pickEscalaMaisRecente, versaoDoNomeArquivo } from "@/lib/escala-versoes";
import { canonicalizarPosto } from "@/lib/posto-graduacao";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade, resolverUnidadePublica } from "@/lib/unidade-escopo";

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
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const lerPagina = (inicio: number) => comUnidade(
      supabaseAdmin.from("escalas").select(
        "id, codigo, unidade_id, tipo, grupo_id, nome_arquivo, storage_path, tamanho_bytes, enviado_em, grupo:escala_grupos(id, nome)",
      ), escopo,
    ).order("enviado_em", { ascending: false }).order("id").range(inicio, inicio + 999);
    const primeira = await lerPagina(0);
    if (primeira.error) throw new Error(primeira.error.message);
    const rows = [...(primeira.data ?? [])];
    let tamanho = rows.length;
    for (let inicio = 1000; tamanho === 1000; inicio += 1000) {
      const pagina = await lerPagina(inicio);
      if (pagina.error) throw new Error(pagina.error.message);
      const itens = pagina.data ?? [];
      rows.push(...itens);
      tamanho = itens.length;
    }
    const grupos = new Map<string, typeof rows>();
    for (const row of rows) {
      const chave = `${row.unidade_id}:${row.codigo}`;
      const grupo = grupos.get(chave) ?? [];
      grupo.push(row);
      grupos.set(chave, grupo);
    }
    const vigentes = new Map([...grupos].map(([chave, grupo]) => [chave, pickEscalaMaisRecente(grupo)?.id]));
    const busca = data.search.toLocaleLowerCase("pt-BR");
    const filtradas = rows.filter((row) => !busca || row.codigo.toLowerCase().includes(busca) || row.nome_arquivo.toLocaleLowerCase("pt-BR").includes(busca));
    const from = (data.page - 1) * data.pageSize;
    return {
      escalas: filtradas.slice(from, from + data.pageSize).map((row) => ({
        ...row,
        atual: vigentes.get(`${row.unidade_id}:${row.codigo}`) === row.id,
        tem_anterior: (grupos.get(`${row.unidade_id}:${row.codigo}`)?.length ?? 0) > 1,
      })),
      total: filtradas.length, page: data.page, pageSize: data.pageSize,
    };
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
    const escopo = await assertAdminUnidade(context.userId);
    const codigo = parseCodigoDoNomeArquivo(data.nome_arquivo);
    if (!codigo) {
      throw new Error(
        `Nome de arquivo fora do padrão. Esperado algo como "01JUL26_8585337_DAS...".`,
      );
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!data.storage_path.startsWith(`${context.userId}/`)) throw new Error("Caminho de arquivo não autorizado.");
    if (data.grupo_id) {
      const { data: grupo } = await supabaseAdmin.from("escala_grupos").select("id").eq("id", data.grupo_id).eq("unidade_id", escopo.unidadeId).maybeSingle();
      if (!grupo) throw new Error("Grupo de outra unidade.");
    }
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
        unidade_id: escopo.unidadeId,
      })
      .select("id, codigo, nome_arquivo, storage_path, enviado_em")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Não foi possível registrar a escala.");
    const { data: versoes, error: versoesError } = await supabaseAdmin.from("escalas")
      .select("id, nome_arquivo, enviado_em").eq("codigo", codigo).eq("unidade_id", escopo.unidadeId);
    if (versoesError) throw new Error(versoesError.message);
    return { escala: row, ...resumoSubstituicao(versoes ?? [], row.id) };
  });

// ============ ADMIN: versão vigente de um código (pré-conferência) ============
export const versaoVigenteEscala = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ codigo: z.string().min(3).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: versoes, error } = await supabaseAdmin.from("escalas")
      .select("id, nome_arquivo, enviado_em").eq("codigo", data.codigo).eq("unidade_id", escopo.unidadeId);
    if (error) throw new Error(error.message);
    const vigente = pickEscalaMaisRecente(versoes ?? []);
    const primeira = primeiraVersao(versoes ?? [], vigente?.nome_arquivo);
    return {
      vigente: vigente ? { nome_arquivo: vigente.nome_arquivo, enviado_em: vigente.enviado_em } : null,
      primeira: primeira ? { nome_arquivo: primeira.nome_arquivo, enviado_em: primeira.enviado_em } : null,
    };
  });

// ============ ADMIN: escalas já cadastradas (para Verificar pastas) ============
// Consulta toda a unidade, não só a página exibida na tela.
export const escalasCadastradasParaPasta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    codigos: z.array(z.string().min(3).max(40)).max(2000),
    tamanhos: z.array(z.number().int().nonnegative()).max(2000),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const out: { codigo: string; nome_arquivo: string; tamanho_bytes: number | null }[] = [];
    const codigos = [...new Set(data.codigos)];
    const tamanhos = [...new Set(data.tamanhos)];
    for (let i = 0; i < codigos.length; i += 200) {
      const { data: rows, error } = await supabaseAdmin.from("escalas")
        .select("codigo, nome_arquivo, tamanho_bytes").eq("unidade_id", escopo.unidadeId)
        .in("codigo", codigos.slice(i, i + 200));
      if (error) throw new Error(error.message);
      out.push(...(rows ?? []));
    }
    for (let i = 0; i < tamanhos.length; i += 200) {
      const { data: rows, error } = await supabaseAdmin.from("escalas")
        .select("codigo, nome_arquivo, tamanho_bytes").eq("unidade_id", escopo.unidadeId)
        .in("tamanho_bytes", tamanhos.slice(i, i + 200));
      if (error) throw new Error(error.message);
      out.push(...(rows ?? []));
    }
    return out;
  });

// ============ ADMIN: excluir escala ============
export const excluirEscalaAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: e1 } = await comUnidade(
      supabaseAdmin.from("escalas").select("storage_path"),
      escopo,
    )
      .eq("id", data.id)
      .maybeSingle();
    if (e1) throw new Error(e1.message);
    if (!row) throw new Error("Escala não encontrada");
    // remove do storage (não falha se já não existir)
    await supabaseAdmin.storage.from("escalas").remove([row.storage_path]);
    const { error: e2 } = await comUnidade(
      supabaseAdmin.from("escalas").delete(),
      escopo,
    ).eq("id", data.id);
    if (e2) throw new Error(e2.message);
    return { ok: true };
  });

// ============ PÚBLICO: buscar a escala mais recente por código ============
// Sem middleware de auth — usado no formulário público de novo relatório.
export const buscarEscalaPorCodigo = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50), unidade_slug: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    // sanitiza — deixa só dígitos e letras
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) throw new Error("Informe um ID válido.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("escalas")
      .select("nome_arquivo, storage_path, enviado_em, unidade_id, tipo, grupo:escala_grupos(nome)")
      .eq("codigo", codigo).eq("unidade_id", await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug));
    if (error) throw new Error(error.message);
    const row = pickEscalaMaisRecente(rows);
    if (!row) {
      return {
        encontrada: false as const,
        mensagem: "Escala não encontrada para este ID. Verifique o número ou contate o administrador.",
      };
    }
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("escalas")
      .createSignedUrl(row.storage_path, 300, { download: row.nome_arquivo });
    if (sErr) throw new Error(sErr.message);
    const { data: uni } = await supabaseAdmin
      .from("configuracao_unidade")
      .select("slug")
      .eq("id", (row as { unidade_id?: number }).unidade_id ?? 1)
      .maybeSingle();
    return {
      encontrada: true as const,
      nome_arquivo: row.nome_arquivo,
      enviado_em: row.enviado_em,
      signed_url: signed.signedUrl,
      unidade_slug: (uni as { slug?: string } | null)?.slug ?? null,
      tipo: row.tipo === "DEJEM" || row.tipo === "DELEGADA" ? row.tipo : null,
      grupo_nome:
        (row.grupo as { nome?: string } | null)?.nome?.trim() || null,
    };
  });

// Versão "não lança": usada no fluxo do novo relatório para permitir
// oferecer o anexo opcional quando a escala oficial ainda não existe.
export const buscarEscalaSeExistir = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50), unidade_slug: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) return { encontrada: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("escalas")
      .select("nome_arquivo, storage_path, enviado_em")
      .eq("codigo", codigo).eq("unidade_id", await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug));
    const row = pickEscalaMaisRecente(rows);
    if (!row) return { encontrada: false as const };
    const { data: signed } = await supabaseAdmin.storage
      .from("escalas")
      .createSignedUrl(row.storage_path, 300, { download: row.nome_arquivo });
    return {
      encontrada: true as const,
      nome_arquivo: row.nome_arquivo,
      enviado_em: row.enviado_em,
      signed_url: signed?.signedUrl ?? null,
    };
  });

// ============ PÚBLICO: descobrir de qual batalhão é um ID de escala ============
// Usado quando o policial abre o link de um batalhão, mas a escala digitada é
// de outro. Só respondemos quando o ID existe em UM único batalhão ativo fora
// do atual — assim o sistema nunca adivinha para onde mandar o usuário.
export const localizarEscalaEmOutraUnidade = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50), unidade_slug: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) return { encontrada: false as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let unidadeAtual: number | null = null;
    try {
      unidadeAtual = await resolverUnidadePublica(data.unidade_slug);
    } catch {
      unidadeAtual = null;
    }

    const { data: rows, error } = await supabaseAdmin
      .from("escalas")
      .select("unidade_id")
      .eq("codigo", codigo);
    if (error || !rows || rows.length === 0) return { encontrada: false as const };

    const ids = [
      ...new Set(
        rows
          .map((r) => (r as { unidade_id?: number }).unidade_id)
          .filter((id): id is number => typeof id === "number"),
      ),
    ].filter((id) => id !== unidadeAtual);
    if (ids.length !== 1) return { encontrada: false as const };

    const { data: uni } = await supabaseAdmin
      .from("configuracao_unidade")
      .select("slug, nome_unidade_curto")
      .eq("id", ids[0])
      .eq("ativo", true)
      .maybeSingle();
    if (!uni?.slug) return { encontrada: false as const };

    return {
      encontrada: true as const,
      slug: uni.slug,
      nome_unidade: uni.nome_unidade_curto ?? null,
    };
  });

// ============ PÚBLICO: usuário anexa PDF de escala não cadastrada ============
export const uploadEscalaUsuario = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        codigo: z.string().trim().min(1).max(50),
        unidade_slug: z.string().optional(),
        nome_arquivo: z.string().trim().min(1).max(200),
        // ~12MB de base64 ≈ 9MB de PDF
        pdf_base64: z.string().min(50).max(16_000_000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) throw new Error("ID da escala inválido.");
    const bin = atob(data.pdf_base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes.length < 200) throw new Error("Arquivo muito pequeno.");
    if (bytes.length > 10 * 1024 * 1024) throw new Error("PDF acima de 10MB.");
    // Confere assinatura PDF
    const header = String.fromCharCode(...bytes.subarray(0, 5));
    if (header !== "%PDF-") throw new Error("O arquivo enviado não é um PDF válido.");
    const { conferirIdEscala } = await import("@/lib/relatorio-composicao.server");
    await conferirIdEscala(bytes, data.nome_arquivo, codigo);

    const safe = data.nome_arquivo.replace(/[^\w\-.]+/g, "_").slice(-120);
    const stamp = Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const storagePath = `uploads-usuario/${unidadeId}/${codigo}/${stamp}-${rand}-${safe}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: upErr } = await supabaseAdmin.storage
      .from("escalas")
      .upload(storagePath, bytes, { contentType: "application/pdf", upsert: false });
    if (upErr) throw new Error(`Falha ao anexar escala: ${upErr.message}`);
    return { storage_path: storagePath, nome_arquivo: data.nome_arquivo };
  });

// ============ PÚBLICO: extrai policiais de um PDF anexado pelo usuário ============
export const extrairPoliciaisDeUpload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ storage_path: z.string().trim().min(3).max(400), unidade_slug: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { caminhoUploadDaUnidade } = await import("@/lib/unidade-isolamento");
    if (!caminhoUploadDaUnidade(data.storage_path, unidadeId)) {
      const { data: legado } = await supabaseAdmin.from("escala_uploads_unidade").select("numero_escala").eq("unidade_id", unidadeId).eq("storage_path", data.storage_path).maybeSingle();
      if (!legado) throw new Error("Anexo não pertence à unidade.");
    }
    const { data: file, error } = await supabaseAdmin.storage
      .from("escalas")
      .download(data.storage_path);
    if (error || !file) return { policiais: [], comandante: null };
    const buffer = new Uint8Array(await file.arrayBuffer());
    return await parsePoliciaisFromPdf(buffer);
  });


// ============ PÚBLICO: extrair policiais da escala (PDF) ============
export const extrairPoliciaisDaEscala = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ codigo: z.string().trim().min(1).max(50), unidade_slug: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const codigo = data.codigo.replace(/[^A-Za-z0-9]/g, "");
    if (!codigo) throw new Error("Informe um ID válido.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("escalas")
      .select("id, storage_path, nome_arquivo, enviado_em, unidade_id")
      .eq("codigo", codigo).eq("unidade_id", await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug));
    if (error) throw new Error(error.message);
    const row = pickEscalaMaisRecente(rows);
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

    const { policiais, comandante, quantidadeEsperada, textLen, erroLeitura, opm: opmEscala, data_servico: dataServicoPdf } =
      await parsePoliciaisFromPdf(buffer, { errorLog: true });

    console.log(
      `[extrairPoliciaisDaEscala] codigo=${codigo} textLen=${textLen} esperado=${quantidadeEsperada ?? "?"} extraido=${policiais.length}`,
    );

    // Audit log: registra se o parse divergiu do "Quantidade" do PDF ou zerou.
    try {
      const status =
        policiais.length === 0
          ? "falha"
          : quantidadeEsperada !== null && policiais.length !== quantidadeEsperada
          ? "incompleto"
          : "ok";
      if (status !== "ok") {
        await supabaseAdmin.from("escalas_parse_log").insert({
          escala_id: row.id,
          unidade_id: (row as { unidade_id?: number }).unidade_id ?? 1,
          codigo,
          arquivo_nome: row.nome_arquivo,
          quantidade_esperada: quantidadeEsperada,
          quantidade_extraida: policiais.length,
          status,
          detalhes: {
            res_extraidos: policiais.map((p) => p.re),
            ...(erroLeitura ? { erro: erroLeitura } : {}),
          },
        });
      }
    } catch (logErr) {
      console.warn("[extrairPoliciaisDaEscala] falha ao gravar log", logErr);
    }

    return { policiais, comandante, opm: opmEscala, data_servico: dataServicoPdf ?? null };
  });

// Helper compartilhado: extrai policiais + comandante direto dos bytes do PDF.
// Usado tanto pela escala oficial (via storage) quanto pelo anexo do usuário.
async function parsePoliciaisFromPdf(
  buffer: Uint8Array,
  _opts: { errorLog?: boolean } = {},
): Promise<{
  policiais: { posto_graduacao: string; re: string; nome: string; opm?: string }[];
  comandante: { posto_graduacao: string; re: string; nome: string } | null;
  quantidadeEsperada: number | null;
  textLen: number;
  data_servico?: string | null;
  hora_inicio?: string | null;
  hora_termino?: string | null;
  erroLeitura?: string | null;
  opm?: string | null;
}> {
  let text = "";
  try {
    // O bundle serverless do unpdf instala o polyfill de DOMMatrix durante o
    // próprio import. Importar um polyfill diferente antes dele fazia o PDF.js
    // enxergar uma implementação parcial em alguns ambientes e interrompia a
    // leitura antes mesmo de extrair o texto.
    const { extractText, getDocumentProxy } = await import("unpdf");
    // PDF.js pode transferir/destacar o ArrayBuffer recebido. Entregue uma
    // cópia exclusiva para que o mesmo arquivo continue utilizável no fluxo.
    const pdf = await getDocumentProxy(Uint8Array.from(buffer));
    const { text: pageTexts } = await extractText(pdf, { mergePages: true });
    text = Array.isArray(pageTexts) ? pageTexts.join("\n") : String(pageTexts ?? "");
  } catch (e) {
    console.error("[parsePoliciaisFromPdf] falha ao extrair texto", e);
    return {
      policiais: [],
      comandante: null,
      quantidadeEsperada: null,
      textLen: 0,
      erroLeitura: e instanceof Error ? e.message : "Falha desconhecida ao ler o PDF",
    };
  }

  const raw = text.replace(/\s+/g, " ");
  type Item = { posto_graduacao: string; re: string; nome: string; opm?: string };
  const policiais: Item[] = [];
  const seen = new Set<string>();

  let quantidadeEsperada: number | null = null;
  const mQtd = raw.match(/Quantidade\s*[:\s]\s*(\d{1,3})\b/i);
  if (mQtd) quantidadeEsperada = parseInt(mQtd[1], 10);

  const anchors = [...raw.matchAll(/(\d{5,7}-[A-Z0-9])/g)];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const re = a[1];
    if (seen.has(re)) continue;
    const idx = a.index ?? 0;

    const before = raw.slice(Math.max(0, idx - 80), idx);
    // Alguns PDFs do SICOORDOP trazem variações não padronizadas no posto
    // (numeração, espaços, pontos ou qualificadores). A lista fechada de
    // abreviações fez a escala 8876285 cair de 4 policiais para zero.
    // Mantenha a captura limitada ao trecho imediatamente anterior ao RE e
    // normalize o valor depois, preservando os numerais do posto.
    const postoMatch = before.match(
      /([0-9A-ZÃÇÕÉÊÁÍÚÀÂÔ][0-9A-ZÃÇÕÉÊÁÍÚÀÂÔ.°º ]{1,30}?\s?PM)\s*$/i,
    );
    if (!postoMatch) continue;
    const posto = canonicalizarPosto(postoMatch[1]);

    const startAfter = idx + re.length;
    const next = anchors[i + 1];
    const upperBound = next ? (next.index ?? raw.length) : raw.length;
    let after = raw.slice(startAfter, upperBound);

    const endMatch = after.match(/\s+\d{1,2}:\d{2}\d+(?:\s|$)|\s+Quantidade|\s+Comandante/);
    if (endMatch && endMatch.index !== undefined) {
      after = after.slice(0, endMatch.index);
    }

    const tokens = after.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;

    const nameTokens: string[] = [];
    const opmTokens: string[] = [];
    const isNameToken = (t: string) => /^[A-ZÃÇÕÉÊÁÍÚÀÂÔ][A-ZÃÇÕÉÊÁÍÚÀÂÔ\-'`´]*$/.test(t);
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

  let comandante: { posto_graduacao: string; re: string; nome: string } | null = null;
  const mCmdBlock = raw.match(/Comandante(?:\s+da\s+Escala)?\s*[:\s]([\s\S]{0,200})/i);
  if (mCmdBlock) {
    const reCmd = mCmdBlock[1].match(/(\d{5,7}-[A-Z0-9])/);
    if (reCmd) {
      const found = policiais.find((p) => p.re === reCmd[1]);
      if (found) {
        comandante = { posto_graduacao: found.posto_graduacao, re: found.re, nome: found.nome };
      }
    }
  }
  // ---- Data e horários extraídos do texto (funciona quando o nome do arquivo
  // não segue o padrão "DDMMMYY ... DAS HHhMM ÀS HHhMM").
  let data_servico: string | null = null;
  const meses: Record<string, string> = {
    JAN: "01", FEV: "02", MAR: "03", ABR: "04", MAI: "05", JUN: "06",
    JUL: "07", AGO: "08", SET: "09", OUT: "10", NOV: "11", DEZ: "12",
  };
  // Dia do serviço: prioriza a data junto de um horário HH:MM (Data Início),
  // ignorando a data de impressão do relatório (seguida de HH:MM:SS).
  const mDataNum = dataServicoDoTexto(raw);
  const mDataAbrev = raw.match(/\b(\d{2})[\s\-]?([A-Z]{3})[\s\-]?(\d{2,4})\b/i);
  if (mDataNum) {
    const ano = mDataNum[3].length === 2 ? `20${mDataNum[3]}` : mDataNum[3];
    data_servico = `${ano}-${mDataNum[2]}-${mDataNum[1]}`;
  } else if (mDataAbrev) {
    const mes = meses[mDataAbrev[2].toUpperCase()];
    if (mes) {
      const ano = mDataAbrev[3].length === 2 ? `20${mDataAbrev[3]}` : mDataAbrev[3];
      data_servico = `${ano}-${mes}-${mDataAbrev[1]}`;
    }
  }

  let hora_inicio: string | null = null;
  let hora_termino: string | null = null;
  const mHora =
    raw.match(/DAS\s+(\d{1,2})[Hh:](\d{2}).*?(?:ÀS|AS)\s+(\d{1,2})[Hh:](\d{2})/i) ??
    raw.match(/(\d{1,2})[Hh:](\d{2})\s*(?:ÀS|AS|[-àÀ–—])\s*(\d{1,2})[Hh:](\d{2})/i);
  if (mHora) {
    hora_inicio = `${mHora[1].padStart(2, "0")}:${mHora[2]}`;
    hora_termino = `${mHora[3].padStart(2, "0")}:${mHora[4]}`;
  }

  return { policiais, comandante, quantidadeEsperada, textLen: raw.length, data_servico, hora_inicio, hora_termino, opm: extrairOpmEscala(raw) };
}


/** Batalhão da escala: prioriza "OPM Responsável" (ex.: "607559000 - 55.BPM/I EM"), depois AISP ("55º BPM/I"). */
function extrairOpmEscala(raw: string): string | null {
  const m =
    raw.match(/\b\d{6,9}\s*-\s*(\d{1,3})\s*[.º°]?\s*BPM\s*\/\s*([A-Z]{1,2})\b/i) ??
    raw.match(/\b(\d{1,3})\s*[º°.]\s*BPM\s*\/\s*([A-Z]{1,2})\b/i);
  return m ? `${m[1]}º BPM/${m[2].toUpperCase()}` : null;
}

export function dataServicoDoTexto(raw: string): RegExpMatchArray | null {
  // 1) Data junto do rótulo "Data Início".
  const rot = raw.match(/Data\s*In[ií]cio[^0-9]{0,40}(\d{2})\/(\d{2})\/(\d{4})/i);
  if (rot) return rot;
  // 2) Todos os pares data + HH:MM (sem segundos): escolhe o mais antigo,
  //    que é o início mesmo quando a escala passa da meia-noite.
  const pares: { m: RegExpMatchArray; chave: string }[] = [];
  for (const m of raw.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\s*(\d{2}):(\d{2})(?!:\d)/g)) {
    pares.push({ m: [m[0], m[1], m[2], m[3]] as unknown as RegExpMatchArray, chave: `${m[3]}${m[2]}${m[1]}${m[4]}${m[5]}` });
  }
  for (const m of raw.matchAll(/(?<![:\d])(\d{2}):(\d{2})(?!:\d)\s*(\d{2})\/(\d{2})\/(\d{4})\b/g)) {
    pares.push({ m: [m[0], m[3], m[4], m[5]] as unknown as RegExpMatchArray, chave: `${m[5]}${m[4]}${m[3]}${m[1]}${m[2]}` });
  }
  if (pares.length) return pares.sort((a, b) => a.chave.localeCompare(b.chave))[0].m;
  const datas = [...raw.matchAll(/\b(\d{2})[\/\-.](\d{2})[\/\-.](\d{2,4})\b(?!\s*\d{2}:\d{2}:\d{2})/g)];
  return datas[0] ?? null;
}

// ============ ADMIN: ler ID/data/horários de um PDF recém-enviado ============
export const lerDadosEscalaUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ storage_path: z.string().min(3).max(400) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdminUnidade(context.userId);
    if (!data.storage_path.startsWith(`${context.userId}/`)) throw new Error("Caminho de arquivo não autorizado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { dadosEscalaDoTexto } = await import("@/lib/escala-dados-pdf");
    const vazio = { codigo: null, data_servico: null, hora_inicio: null, hora_termino: null };
    const { data: file, error } = await supabaseAdmin.storage.from("escalas").download(data.storage_path);
    if (error || !file) return vazio;
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      const { text } = await extractText(pdf, { mergePages: true });
      return dadosEscalaDoTexto(Array.isArray(text) ? text.join("\n") : String(text ?? ""));
    } catch (e) {
      console.error("[lerDadosEscalaUpload] falha ao ler PDF", e);
      return vazio;
    }
  });
