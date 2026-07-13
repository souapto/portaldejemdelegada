import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const gerarSchema = z.object({ relatorioId: z.string().uuid() });
const signedSchema = z.object({ codigo: z.string().min(3).max(50) });

export const gerarRelatorioPdf = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => gerarSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { generateRelatorioPdf } = await import("@/lib/pdf/relatorio-template");

    // Load relatorio + children
    const { data: rel, error: relErr } = await supabaseAdmin
      .from("relatorios")
      .select("*")
      .eq("id", data.relatorioId)
      .single();
    if (relErr || !rel) throw new Error(`Relatório não encontrado: ${relErr?.message ?? "?"}`);

    const [{ data: equipe, error: eqErr }, { data: distribuicao, error: dErr }] = await Promise.all([
      supabaseAdmin
        .from("equipe")
        .select("posto_graduacao, re, nome, telefone")
        .eq("relatorio_id", data.relatorioId),
      supabaseAdmin
        .from("distribuicao")
        .select("viatura, equipe, local")
        .eq("relatorio_id", data.relatorioId),
    ]);
    if (eqErr) throw new Error(`Falha ao carregar equipe: ${eqErr.message}`);
    if (dErr) throw new Error(`Falha ao carregar distribuição: ${dErr.message}`);

    const pdfBytes = await generateRelatorioPdf({
      codigo_relatorio: rel.codigo_relatorio!,
      tipo_servico: rel.tipo_servico as "DJEM" | "DELEGADA",
      numero_escala: rel.numero_escala ?? "",
      opm: rel.opm ?? "",
      livro_id: rel.livro_id ?? "",
      protocolo: rel.protocolo ?? "",
      data_servico: rel.data_servico ?? "",
      hora_inicio: rel.hora_inicio ?? "",
      hora_termino: rel.hora_termino ?? "",
      oficiais: rel.oficiais ?? 0,
      pracas: rel.pracas ?? 0,
      total_efetivo: rel.total_efetivo ?? 0,
      viaturas_4_rodas: rel.viaturas_4_rodas ?? 0,
      viaturas_2_rodas: rel.viaturas_2_rodas ?? 0,
      historico: rel.historico ?? "",
      observacoes: rel.observacoes,
      chefe_escala_posto: rel.chefe_escala_posto ?? "",
      chefe_escala_nome: rel.chefe_escala_nome ?? "",
      coordenador_posto: rel.coordenador_posto ?? "",
      coordenador_nome: rel.coordenador_nome ?? "",
      enviado_em: rel.enviado_em ?? new Date().toISOString(),
      equipe: (equipe ?? []).map((e) => ({
        posto_graduacao: e.posto_graduacao ?? "",
        re: e.re ?? "",
        nome: e.nome ?? "",
        telefone: e.telefone ?? "",
      })),
      distribuicao: (distribuicao ?? []).map((d) => ({
        viatura: d.viatura ?? "",
        equipe: d.equipe ?? "",
        local: d.local ?? "",
      })),
    });

    const path = `${rel.codigo_relatorio}.pdf`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .upload(path, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (upErr) throw new Error(`Falha ao salvar PDF: ${upErr.message}`);

    // Record in anexos (idempotent: delete previous relatorio_pdf entries for this relatorio)
    await supabaseAdmin
      .from("anexos")
      .delete()
      .eq("relatorio_id", data.relatorioId)
      .eq("tipo_arquivo", "relatorio_pdf");
    const { error: anErr } = await supabaseAdmin.from("anexos").insert({
      relatorio_id: data.relatorioId,
      tipo_arquivo: "relatorio_pdf",
      caminho_storage: path,
    });
    if (anErr) throw new Error(`Falha ao registrar anexo: ${anErr.message}`);

    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .createSignedUrl(path, 300);
    if (sErr) throw new Error(`Falha ao gerar URL: ${sErr.message}`);

    return { codigo: rel.codigo_relatorio!, path, signed_url: signed.signedUrl };
  });

export const getRelatorioPdfSignedUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signedSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${data.codigo}.pdf`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .createSignedUrl(path, 300);
    if (error) throw new Error(error.message);
    return { signed_url: signed.signedUrl };
  });
