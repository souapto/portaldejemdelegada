import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { validarPdfEscala, estadoEscalaPorPaginas, idsEscalaNoTexto } from "@/lib/pdf/escala-composicao";
import { mergeEscalaWithRelatorio } from "@/lib/pdf/merge-with-escala.server";
import { parseCodigoDoNomeArquivo } from "@/lib/escalas.functions";
import { PDFDocument } from "pdf-lib";
import { pickEscalaMaisRecente } from "@/lib/escala-versoes";

export async function textosPdf(bytes: Uint8Array): Promise<string[]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(Uint8Array.from(bytes));
  try {
    const paginas: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      paginas.push(content.items.map((it) => "str" in it ? it.str : "").join(" "));
    }
    return paginas;
  } finally { await pdf.destroy(); }
}

export async function conferirIdEscala(bytes: Uint8Array, nome: string, esperado: string) {
  await validarPdfEscala(bytes);
  const nomeId = parseCodigoDoNomeArquivo(nome);
  const textoIds = idsEscalaNoTexto((await textosPdf(bytes)).join(" "));
  if (textoIds.length > 1) throw new Error("O PDF contém IDs de escalas diferentes. Envie apenas a escala correspondente ao relatório.");
  const textoId = textoIds[0] ?? null;
  if ((nomeId && nomeId !== esperado) || (textoId && textoId !== esperado)) throw new Error(`Esta escala não corresponde ao ID ${esperado}.`);
  if (!nomeId && !textoId) throw new Error(`Não foi possível identificar o ID ${esperado}. Envie a escala com o ID no nome do arquivo ou no conteúdo.`);
}

export async function baixarPdfPrivado(bucket: "relatorios_pdf" | "relatorio-composicao" | "escalas", path: string) {
  const { data, error } = await supabaseAdmin.storage.from(bucket).download(path);
  if (error || !data) throw new Error("Não foi possível carregar o documento original. Nenhuma alteração foi feita.");
  return new Uint8Array(await data.arrayBuffer());
}

export async function situacaoEscalaRelatorio(rel: { escala_incluida: boolean | null; pdf_atual_path: string | null; codigo_relatorio: string }): Promise<boolean | null> {
  if (rel.escala_incluida !== null) return rel.escala_incluida;
  try {
    return estadoEscalaPorPaginas(await textosPdf(await baixarPdfPrivado("relatorios_pdf", rel.pdf_atual_path ?? `${rel.codigo_relatorio}.pdf`)));
  } catch { return null; }
}

export async function completarRelatorioComEscala(relatorioId: string, escalaId: string, adminId: string, unidadePermitida: number, superAdmin: boolean) {
  const { data: rel, error } = await supabaseAdmin.from("relatorios").select("*").eq("id", relatorioId).single();
  if (error || !rel || (!superAdmin && rel.unidade_id !== unidadePermitida)) throw new Error("Relatório não encontrado ou acesso negado.");
  const { data: escala } = await supabaseAdmin.from("escalas").select("*").eq("id", escalaId).eq("unidade_id", rel.unidade_id).eq("codigo", rel.numero_escala ?? "").single();
  if (!escala) throw new Error("A escala deve ter o mesmo ID e unidade do relatório.");
  const { data: versoes, error: versoesError } = await supabaseAdmin.from("escalas").select("id,nome_arquivo,enviado_em").eq("unidade_id", rel.unidade_id).eq("codigo", escala.codigo);
  if (versoesError || pickEscalaMaisRecente(versoes)?.id !== escala.id) throw new Error("Use a versão vigente da escala para completar o relatório.");
  const situacao = await situacaoEscalaRelatorio(rel);
  if (situacao === true) return { jaCompleto: true, assinaturaDisponivel: true };
  if (situacao === null) throw new Error("Não foi possível confirmar se o PDF já contém a escala. Nenhuma alteração foi feita.");
  const escalaBytes = await baixarPdfPrivado("escalas", escala.storage_path);
  await conferirIdEscala(escalaBytes, escala.nome_arquivo, rel.numero_escala ?? "");
  const { data: composicao, error: compError } = await supabaseAdmin.from("relatorio_composicao").select("*").eq("relatorio_id", rel.id).maybeSingle();
  if (compError) throw new Error("Não foi possível carregar os dados privados do relatório.");
  const base = composicao
    ? await baixarPdfPrivado("relatorio-composicao", composicao.relatorio_base_path)
    : await baixarPdfPrivado("relatorios_pdf", rel.pdf_atual_path ?? `${rel.codigo_relatorio}.pdf`);
  let assinatura: string | null = null;
  if (composicao?.assinatura_path) {
    const { data: blob, error: sigError } = await supabaseAdmin.storage.from("relatorio-composicao").download(composicao.assinatura_path);
    if (sigError || !blob) throw new Error("Não foi possível carregar a assinatura preservada. Tente novamente.");
    assinatura = await blob.text();
  }
  const { data: equipe, error: eqError } = await supabaseAdmin.from("equipe").select("re,nome,ausente").eq("relatorio_id", rel.id);
  if (eqError) throw new Error("Não foi possível conferir os policiais ausentes.");
  const merged = await mergeEscalaWithRelatorio({ escalaBytes, relatorioBytes: base, chefeAssinaturaPng: assinatura, chefeRe: composicao?.encarregado_re, ausentes: (equipe ?? []).filter((m) => m.ausente === true).map((m) => ({ re: m.re ?? "", nome: m.nome ?? "" })) });
  if (!merged.escalaIncluded) throw new Error("Não foi possível incluir a escala. O PDF anterior foi preservado.");
  const path = `versoes/${rel.id}/${crypto.randomUUID()}.pdf`;
  const { error: upError } = await supabaseAdmin.storage.from("relatorios_pdf").upload(path, merged.bytes, { contentType: "application/pdf" });
  if (upError) throw new Error("Falha ao salvar o PDF completo. O PDF anterior foi preservado.");
  const originalEscala = await PDFDocument.load(Uint8Array.from(escalaBytes));
  const completo = await PDFDocument.load(Uint8Array.from(merged.bytes));
  const folha = await PDFDocument.create();
  const paginas = await folha.copyPages(completo, Array.from({ length: originalEscala.getPageCount() }, (_, i) => i));
  paginas.forEach((p) => folha.addPage(p));
  const { error: folhaError } = await supabaseAdmin.storage.from("escalas_assinadas").upload(path, await folha.save(), { contentType: "application/pdf" });
  if (folhaError) {
    await supabaseAdmin.storage.from("relatorios_pdf").remove([path]);
    throw new Error("Falha ao salvar a folha da escala. O PDF anterior foi preservado.");
  }
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", merged.bytes as BufferSource))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data: publicado, error: pubError } = await supabaseAdmin.rpc("publicar_composicao_relatorio", { _id: rel.id, _versao: rel.pdf_versao, _path: path, _escala_path: escala.storage_path, _nome: escala.nome_arquivo, _hash: hash, _admin: adminId });
  if (pubError || !publicado) {
    await supabaseAdmin.storage.from("relatorios_pdf").remove([path]);
    await supabaseAdmin.storage.from("escalas_assinadas").remove([path]);
    throw new Error("O relatório foi atualizado em outra tentativa ou não pôde ser salvo. Atualize a tela antes de tentar novamente.");
  }
  await supabaseAdmin.from("admin_auditoria").insert({ admin_id: adminId, acao: "anexar_escala", relatorio_id: rel.id, unidade_id: rel.unidade_id, metadata: { escala_id: escala.id, pdf_versao: rel.pdf_versao + 1, pdf_sha256: hash, assinatura_disponivel: !!assinatura } });
  return { jaCompleto: false, assinaturaDisponivel: !!assinatura, assinaturaAplicada: merged.assinaturaAplicada };
}