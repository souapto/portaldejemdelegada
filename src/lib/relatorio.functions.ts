import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { relatorioSchema } from "@/lib/relatorio-schema";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildEscalaFilename } from "@/lib/relatorio-nome-pdf";


const gerarSchema = z.object({ relatorioId: z.string().uuid() });
const signedSchema = z.object({ codigo: z.string().min(3).max(50) });
const submitSchema = z.object({
  unidade_slug: z.string().optional(),
  // Opcional no schema para que páginas abertas com versão antiga recebam
  // uma mensagem clara (recarregar) em vez de um erro técnico de validação.
  device_id: z.string().max(128).optional(),
  relatorio: relatorioSchema,
});

const integranteInputSchema = z.object({
  posto_graduacao: z.string(),
  re: z.string(),
  nome: z.string(),
  telefone: z.string(),
  assinatura_png: z.string().max(400_000).optional().default(""),
  ausente: z.boolean().optional().default(false),
  encarregado: z.boolean().optional().default(false),
});


const previewSchema = z.object({
  unidade_slug: z.string().optional(),
  tipo_servico: z.enum(["DEJEM", "DELEGADA"]),
  dejem_subtipo: z.string().optional().default(""),
  numero_escala: z.string(),
  opm: z.string(),
  data_servico: z.string(),
  hora_inicio: z.string(),
  hora_termino: z.string(),
  mapa_forca: z.string().optional().default(""),
  protocolo_resultado: z.string().optional().default(""),
  sicoordop_indisponivel: z.boolean().optional().default(false),
  processo_sei: z.string().optional().default(""),
  oficiais: z.number(),
  pracas: z.number(),
  viaturas_4_rodas: z.number(),
  viaturas_2_rodas: z.number(),
  historico: z.string(),
  observacoes: z.string().nullable().optional(),
  chefe_escala_posto: z.string(),
  chefe_escala_nome: z.string(),
  chefe_escala_assinatura: z.string().max(400_000).optional().default(""),
  escala_upload_path: z.string().max(400).nullable().optional(),
  equipe: z.array(integranteInputSchema),
  distribuicao: z.array(
    z.object({
      viatura: z.string(),
      equipe: z.string(),
      local: z.string(),
      tipo_equipe: z.enum(["VIATURA_4_RODAS", "MOTOS"]).optional().default("VIATURA_4_RODAS"),
      grupo_equipe: z.string().uuid().nullable().optional().default(null),
    }),
  ),
});

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export const previewRelatorioPdf = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => previewSchema.parse(input))
  .handler(async ({ data }) => {
    const { generateRelatorioPdf } = await import("@/lib/pdf/relatorio-template");
    const { fetchEscalaInfo, mergeEscalaWithRelatorio } = await import(
      "@/lib/pdf/merge-with-escala.server"
    );

    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const ausentesEquipe = data.equipe.filter((m) => !!m.ausente);



    const relatorioBytes = await generateRelatorioPdf({
      codigo_relatorio: "PRÉ-VISUALIZAÇÃO",
      tipo_servico: data.tipo_servico,
      numero_escala: data.numero_escala,
      opm: data.opm,
      data_servico: data.data_servico,
      hora_inicio: data.hora_inicio,
      hora_termino: data.hora_termino,
      oficiais: data.oficiais,
      pracas: data.pracas,
      total_efetivo: data.oficiais + data.pracas,
      viaturas_4_rodas: data.viaturas_4_rodas,
      viaturas_2_rodas: data.viaturas_2_rodas,
      historico: data.historico,
      observacoes: data.observacoes ?? null,
      mapa_forca: data.mapa_forca || null,
      protocolo_resultado: data.protocolo_resultado || null,
      sicoordop_indisponivel: !!data.sicoordop_indisponivel,
      processo_sei: data.processo_sei || null,
      chefe_escala_posto: data.chefe_escala_posto,
      chefe_escala_nome: data.chefe_escala_nome,
      chefe_escala_assinatura: data.chefe_escala_assinatura || null,
      enviado_em: new Date().toISOString(),
      equipe: data.equipe.map((m) => ({
        posto_graduacao: m.posto_graduacao,
        re: m.re,
        nome: m.nome,
        telefone: m.telefone,
        assinatura_png: m.assinatura_png || null,
        ausente: !!m.ausente,
      })),
      distribuicao: data.distribuicao,
    });

    const escalaInfo = data.numero_escala
      ? await fetchEscalaInfo(data.numero_escala, data.escala_upload_path ?? null, unidadeId)
      : null;
    const encarregado = data.equipe.find((m) => m.encarregado && !m.ausente);
    console.log("[previewRelatorioPdf] escala bytes=", escalaInfo?.bytes?.length ?? "null");

    const merged = await mergeEscalaWithRelatorio({
      escalaBytes: escalaInfo?.bytes ?? null,
      relatorioBytes,
      chefeAssinaturaPng: data.chefe_escala_assinatura || null,
      chefeRe: encarregado?.re ?? null,
      ausentes: ausentesEquipe.map((m) => ({ re: m.re, nome: m.nome })),
    });

    return {
      pdf_base64: bytesToBase64(merged.bytes),
      merged_with_escala: merged.escalaIncluded,
      escala_encontrada: !!escalaInfo,
      ausentes_count: ausentesEquipe.length,
    };
  });


async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const submitRelatorio = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { generateRelatorioPdf } = await import("@/lib/pdf/relatorio-template");
    const { fetchEscalaInfo, mergeEscalaWithRelatorio } = await import(
      "@/lib/pdf/merge-with-escala.server"
    );
    const QRCode = (await import("qrcode")).default;
    const { avaliarDataServico } = await import("@/lib/relatorio-schema");

    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    // Página antiga (aberta antes de uma atualização) pode não mandar a
    // identificação do aparelho: aceita o envio e registra como aparelho diferente.
    if (!data.device_id || data.device_id.length < 8) {
      data = { ...data, device_id: `sem-id-${crypto.randomUUID()}` };
    }
    const values = data.relatorio;
    if (values.tipo_servico !== "DEJEM" && values.tipo_servico !== "DELEGADA") {
      throw new Error("Selecione o tipo de serviço (DEJEM ou DELEGADA) antes de enviar.");
    }
    const tipoServico = values.tipo_servico;
    const relatorioId = crypto.randomUUID();
    const enviadoEm = new Date().toISOString();

    // Item 6 — revalida a data com o relógio do servidor.
    const avaliacaoData = avaliarDataServico(values.data_servico);
    if (!avaliacaoData.ok) {
      throw new Error(
        avaliacaoData.motivo === "futura"
          ? "Data do serviço não pode ser mais de 1 dia no futuro."
          : "Data do serviço muito antiga. Verifique antes de enviar.",
      );
    }
    // Bloqueia envios com data mais de 7 dias no passado como "suspeita" — permite gravar mas marca.
    const dataSuspeita = avaliacaoData.diasDiferenca < -7;

    // Item 8 — dedup RE na equipe (server-side, defesa em profundidade).
    const vistos = new Set<string>();
    for (const m of values.equipe) {
      const re = (m.re ?? "").trim();
      if (!re) continue;
      if (vistos.has(re)) {
        throw new Error(`RE ${re} aparece duplicado na equipe. Cada policial só pode ser adicionado uma vez.`);
      }
      vistos.add(re);
    }


    // 1. Carrega dados de posse do rascunho (RE responsável, device, histórico de trocas).
    const { data: posseRow } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("re_responsavel, nome_responsavel, device_id, historico_posses")
      .eq("numero_escala", values.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();
    const posse = posseRow as {
      re_responsavel?: string | null;
      nome_responsavel?: string | null;
      device_id?: string | null;
      historico_posses?: unknown;
    } | null;
    const historicoArr: unknown[] = Array.isArray(posse?.historico_posses)
      ? [...(posse?.historico_posses as unknown[])]
      : [];
    // Não bloqueia o envio quando a posse não confere (página antiga,
    // atualização no meio, rascunho apagado): registra para o administrador.
    const posseConfere = !!posse?.device_id && posse.device_id === data.device_id;
    if (!posseConfere) {
      historicoArr.push({
        tipo: "envio_outro_aparelho",
        em: enviadoEm,
        device_anterior: posse?.device_id ?? null,
        device_novo: data.device_id,
        re_novo: posse?.re_responsavel ?? null,
      });
    }
    const trocouDeDispositivo = !posseConfere || historicoArr.some(
      (e) => typeof e === "object" && e !== null && (e as { tipo?: string }).tipo === "posse_trocada",
    );

    // 2. Reserva código (somente após as verificações)
    const { data: codigoData, error: codigoErr } = await supabaseAdmin.rpc(
      "gerar_codigo_relatorio",
      { _tipo: values.tipo_servico },
    );
    if (codigoErr || !codigoData) {
      throw new Error(`Falha ao gerar código: ${codigoErr?.message ?? "sem retorno"}`);
    }
    const codigo = codigoData as string;

    // 3. Insert relatorio row
    const { data: insertedRel, error: relErr } = await supabaseAdmin
      .from("relatorios")
      .insert({
        id: relatorioId,
        unidade_id: unidadeId,
        codigo_relatorio: codigo,
        tipo_servico: tipoServico,
        dejem_subtipo:
          values.tipo_servico === "DEJEM" ? values.dejem_subtipo || null : null,
        numero_escala: values.numero_escala,
        opm: values.opm,
        data_servico: values.data_servico,
        hora_inicio: values.hora_inicio,
        hora_termino: values.hora_termino,
        oficiais: values.oficiais,
        pracas: values.pracas,
        total_efetivo: values.oficiais + values.pracas,
        viaturas_4_rodas: values.viaturas_4_rodas,
        viaturas_2_rodas: values.viaturas_2_rodas,
        historico: values.historico,
        observacoes: values.observacoes || null,
        mapa_forca: values.mapa_forca || null,
        protocolo_resultado: values.protocolo_resultado || null,
        sicoordop_indisponivel: !!values.sicoordop_indisponivel,
        processo_sei: values.processo_sei || null,
        chefe_escala_posto: values.chefe_escala_posto,
        chefe_escala_nome: values.chefe_escala_nome,
        usuario_id: null,
        enviado_em: enviadoEm,
        re_responsavel: posse?.re_responsavel ?? null,
        nome_responsavel: posse?.nome_responsavel ?? null,
        device_id: data.device_id,
        historico_posses: historicoArr as never,
        trocou_de_dispositivo: trocouDeDispositivo,
        data_suspeita: dataSuspeita,
        escala_upload_path: values.escala_upload_path ?? null,
      })
      .select("protocolo,unidade_id")
      .single();
    if (relErr) throw new Error(`Falha ao salvar relatório: ${relErr.message}`);
    const protocolo = insertedRel?.protocolo ?? null;

    // 3. Insert equipe (strip signature — DB column doesn't exist)
    const { error: eqErr } = await supabaseAdmin.from("equipe").insert(
      values.equipe.map((integrante) => ({
        posto_graduacao: integrante.posto_graduacao,
        re: integrante.re,
        nome: integrante.nome,
        telefone: integrante.telefone,
        ausente: !!integrante.ausente,
        relatorio_id: relatorioId,
      })),
    );
    if (eqErr) throw new Error(`Falha ao salvar equipe: ${eqErr.message}`);

    // 4. Insert distribuição
    const { error: dErr } = await supabaseAdmin
      .from("distribuicao")
      .insert(values.distribuicao.map((item, ordem) => ({
        viatura: item.viatura,
        equipe: item.equipe,
        local: item.local,
        tipo_equipe: item.tipo_equipe ?? "VIATURA_4_RODAS",
        grupo_equipe: item.grupo_equipe ?? null,
        ordem,
        relatorio_id: relatorioId,
      })));
    if (dErr) throw new Error(`Falha ao salvar distribuição: ${dErr.message}`);

    // 5. Generate merged final PDF (escala + relatorio, both signed)
    let qrPng: Uint8Array | null = null;
    if (protocolo) {
      try {
        const siteUrl =
          process.env.SITE_URL ||
          process.env.PUBLIC_SITE_URL ||
          "https://portaldejemdelegada.lovable.app";
        const dataUrl = await QRCode.toDataURL(
          `${siteUrl}/consulta/${encodeURIComponent(protocolo)}`,
          { errorCorrectionLevel: "M", margin: 1, width: 300 },
        );
        const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        qrPng = arr;
      } catch {
        qrPng = null;
      }
    }

    const relatorioBytes = await generateRelatorioPdf({
      codigo_relatorio: codigo,
      protocolo,
      tipo_servico: tipoServico,
      numero_escala: values.numero_escala,
      opm: values.opm,
      data_servico: values.data_servico,
      hora_inicio: values.hora_inicio,
      hora_termino: values.hora_termino,
      oficiais: values.oficiais,
      pracas: values.pracas,
      total_efetivo: values.oficiais + values.pracas,
      viaturas_4_rodas: values.viaturas_4_rodas,
      viaturas_2_rodas: values.viaturas_2_rodas,
      historico: values.historico,
      observacoes: values.observacoes || null,
      mapa_forca: values.mapa_forca || null,
      protocolo_resultado: values.protocolo_resultado || null,
      sicoordop_indisponivel: !!values.sicoordop_indisponivel,
      processo_sei: values.processo_sei || null,
      chefe_escala_posto: values.chefe_escala_posto,
      chefe_escala_nome: values.chefe_escala_nome,
      chefe_escala_assinatura: values.chefe_escala_assinatura || null,
      enviado_em: enviadoEm,
      equipe: values.equipe.map((m) => ({
        posto_graduacao: m.posto_graduacao,
        re: m.re,
        nome: m.nome,
        telefone: m.telefone,
        assinatura_png: m.assinatura_png || null,
        ausente: !!m.ausente,
      })),
      distribuicao: values.distribuicao,
      qr_png: qrPng,
    });

    const escalaInfo = await fetchEscalaInfo(values.numero_escala, values.escala_upload_path ?? null, unidadeId);
    const encarregado = values.equipe.find((m) => m.encarregado && !m.ausente);
    const finalPdf = await mergeEscalaWithRelatorio({
      escalaBytes: escalaInfo?.bytes ?? null,
      relatorioBytes,
      chefeAssinaturaPng: values.chefe_escala_assinatura || null,
      chefeRe: encarregado?.re ?? null,
      ausentes: values.equipe
        .filter((m) => m.ausente)
        .map((m) => ({ re: m.re, nome: m.nome })),
    });
    const arquivoNome = values.escala_upload_path
      ? buildEscalaFilename(values)
      : escalaInfo?.nomeArquivo ?? null;

    // Preserve the already signed report separately; never reconstruct signatures.
    if (!finalPdf.escalaIncluded) {
      const basePath = `${relatorioId}/relatorio-assinado.pdf`;
      const sigPath = values.chefe_escala_assinatura && encarregado?.re ? `${relatorioId}/assinatura.txt` : null;
      const { error: baseError } = await supabaseAdmin.storage.from("relatorio-composicao").upload(basePath, relatorioBytes, { contentType: "application/pdf" });
      if (baseError) throw new Error("Não foi possível preservar o relatório assinado. Tente novamente.");
      if (sigPath) {
        const { error: sigError } = await supabaseAdmin.storage.from("relatorio-composicao").upload(sigPath, values.chefe_escala_assinatura, { contentType: "text/plain" });
        if (sigError) throw new Error("Não foi possível preservar a assinatura. Tente novamente.");
      }
      if (!insertedRel) throw new Error("Relatório não encontrado após o envio.");
      const { error: compError } = await supabaseAdmin.from("relatorio_composicao").insert({ relatorio_id: relatorioId, unidade_id: insertedRel.unidade_id, relatorio_base_path: basePath, assinatura_path: sigPath, encarregado_re: encarregado?.re ?? null });
      if (compError) throw new Error("Não foi possível registrar a composição do relatório.");
    }

    // 6. Save final PDF as the relatorio artifact
    const path = `${codigo}.pdf`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .upload(path, finalPdf.bytes, { contentType: "application/pdf", upsert: true });
    if (upErr) throw new Error(`Falha ao salvar PDF: ${upErr.message}`);

    // 7. Register anexo
    const { error: anErr } = await supabaseAdmin.from("anexos").insert({
      relatorio_id: relatorioId,
      tipo_arquivo: "relatorio_pdf",
      caminho_storage: path,
    });
    if (anErr) throw new Error(`Falha ao registrar anexo: ${anErr.message}`);

    if (finalPdf.escalaIncluded && escalaInfo) {
      const { PDFDocument } = await import("pdf-lib");
      const escalaDoc = await PDFDocument.load(Uint8Array.from(escalaInfo.bytes));
      const completoDoc = await PDFDocument.load(Uint8Array.from(finalPdf.bytes));
      const folhaDoc = await PDFDocument.create();
      const folhas = await folhaDoc.copyPages(completoDoc, Array.from({ length: escalaDoc.getPageCount() }, (_, i) => i));
      folhas.forEach((p) => folhaDoc.addPage(p));
      const { error: folhaError } = await supabaseAdmin.storage.from("escalas_assinadas").upload(path, await folhaDoc.save(), { contentType: "application/pdf", upsert: true });
      if (folhaError) throw new Error("Não foi possível salvar a folha da escala incluída.");
      const { error: folhaAnexoError } = await supabaseAdmin.from("anexos").insert({ relatorio_id: relatorioId, tipo_arquivo: "escala_assinada", caminho_storage: path });
      if (folhaAnexoError) throw new Error("Não foi possível registrar a escala incluída.");
    }

    // 8. Persist original filename da escala + hash SHA-256 do PDF final (item 9)
    const pdfSha256 = await sha256Hex(finalPdf.bytes);
    const { error: pdfMetadataError } = await supabaseAdmin
      .from("relatorios")
      .update({
        ...(arquivoNome ? { arquivo_nome: arquivoNome } : {}),
        pdf_sha256: pdfSha256,
        pdf_versao: 1,
        escala_incluida: finalPdf.escalaIncluded,
        pdf_atual_path: path,
      })
      .eq("id", relatorioId);

    if (pdfMetadataError) throw new Error("Não foi possível concluir o registro do PDF. Tente novamente.");

    return { codigo, protocolo, enviado_em: enviadoEm };
  });

// Consulta pública por protocolo (usada pelo QR Code)
export const consultarPorProtocolo = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ protocolo: z.string().trim().min(3).max(50) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rel, error } = await supabaseAdmin
      .from("relatorios")
      .select(
        "protocolo, codigo_relatorio, tipo_servico, numero_escala, opm, data_servico, hora_inicio, hora_termino, total_efetivo, chefe_escala_posto, chefe_escala_nome, enviado_em, pdf_sha256, pdf_versao",
      )
      .eq("protocolo", data.protocolo)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { relatorio: rel ?? null };
  });


export const gerarRelatorioPdf = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => gerarSchema.parse(input))
  .handler(async ({ data }) => {
    const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
    return gerarRelatorioPdfById(data.relatorioId);
  });

export const getRelatorioPdfSignedUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signedSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rel } = await supabaseAdmin.from("relatorios").select("pdf_atual_path").eq("codigo_relatorio", data.codigo).maybeSingle();
    const path = rel?.pdf_atual_path ?? `${data.codigo}.pdf`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .createSignedUrl(path, 300);
    if (error) throw new Error(error.message);
    return { signed_url: signed.signedUrl };
  });

// Lista os relatórios do próprio usuário autenticado
export const listarMeusRelatorios = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("relatorios")
      .select(
        "id, protocolo, codigo_relatorio, tipo_servico, dejem_subtipo, opm, data_servico, hora_inicio, hora_termino, total_efetivo, enviado_em, criado_em",
      )
      .eq("usuario_id", context.userId)
      .order("enviado_em", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return { relatorios: data ?? [] };
  });

/**
 * Lista sugestões de viaturas já usadas em relatórios anteriores.
 * Endpoint público (sem PII) — retorna apenas o texto da viatura,
 * ordenado por frequência de uso.
 */
export const listarSugestoesViatura = createServerFn({ method: "POST" }).inputValidator((input: unknown) => z.object({ unidade_slug: z.string().optional() }).parse(input ?? {})).handler(
  async ({ data: input }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("distribuicao")
      .select("viatura, relatorios!inner(unidade_id)")
      .eq("relatorios.unidade_id", await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(input.unidade_slug))
      .not("viatura", "is", null)
      .limit(2000);
    if (error) throw new Error(error.message);
    const contagem = new Map<string, { label: string; count: number }>();
    for (const row of data ?? []) {
      const raw = ((row as { viatura: string | null }).viatura ?? "").trim();
      if (!raw) continue;
      const key = raw.toUpperCase();
      const atual = contagem.get(key);
      if (atual) atual.count += 1;
      else contagem.set(key, { label: raw, count: 1 });
    }
    const sugestoes = Array.from(contagem.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 100)
      .map((s) => s.label);
    return { sugestoes };
  },
);


