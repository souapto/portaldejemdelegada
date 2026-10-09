import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function gerarRelatorioPdfById(relatorioId: string) {
  const { data: rel, error: relErr } = await supabaseAdmin
    .from("relatorios")
    .select("*")
    .eq("id", relatorioId)
    .single();
  if (relErr || !rel) throw new Error(`Relatório não encontrado: ${relErr?.message ?? "?"}`);

  // Never regenerate a received document from rows that do not contain signatures.
  const preservedPath = rel.pdf_atual_path ?? `${rel.codigo_relatorio}.pdf`;
  const { data: preserved } = await supabaseAdmin.storage.from("relatorios_pdf").download(preservedPath);
  if (preserved) {
    const { data: signed, error } = await supabaseAdmin.storage.from("relatorios_pdf").createSignedUrl(preservedPath, 300);
    if (error || !signed) throw new Error("Não foi possível abrir o PDF original.");
    return { codigo: rel.codigo_relatorio, protocolo: rel.protocolo, path: preservedPath, signed_url: signed.signedUrl, pdf_sha256: rel.pdf_sha256, pdf_versao: rel.pdf_versao };
  }
  throw new Error("O PDF original não está disponível. A regeração sem as assinaturas foi bloqueada.");

}
