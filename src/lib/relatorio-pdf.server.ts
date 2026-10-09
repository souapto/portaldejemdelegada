import QRCode from "qrcode";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { generateRelatorioPdf } from "@/lib/pdf/relatorio-template";
import { fetchEscalaInfo, mergeEscalaWithRelatorio } from "@/lib/pdf/merge-with-escala.server";

function siteUrl(): string {
  return (
    process.env.SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    "https://portaldejemdelegada.lovable.app"
  );
}

async function makeQrPng(text: string): Promise<Uint8Array | null> {
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 300,
      color: { dark: "#000000", light: "#FFFFFF" },
    });
    const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  } catch {
    return null;
  }
}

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

  const [{ data: equipe, error: eqErr }, { data: distribuicao, error: dErr }] = await Promise.all([
    supabaseAdmin
      .from("equipe")
      .select("posto_graduacao, re, nome, telefone, ausente")
      .eq("relatorio_id", relatorioId),
    supabaseAdmin
      .from("distribuicao")
      .select("viatura, equipe, local, tipo_equipe, grupo_equipe")
      .eq("relatorio_id", relatorioId)
      .order("ordem", { ascending: true }),
  ]);
  if (eqErr) throw new Error(`Falha ao carregar equipe: ${eqErr.message}`);
  if (dErr) throw new Error(`Falha ao carregar distribuição: ${dErr.message}`);

  const protocolo = rel.protocolo ?? null;
  const qrUrl = protocolo ? `${siteUrl()}/consulta/${encodeURIComponent(protocolo)}` : "";
  const qrPng = protocolo ? await makeQrPng(qrUrl) : null;

  const equipeNorm = (equipe ?? []).map((integrante) => ({
    posto_graduacao: integrante.posto_graduacao ?? "",
    re: integrante.re ?? "",
    nome: integrante.nome ?? "",
    telefone: integrante.telefone ?? "",
    ausente: !!integrante.ausente,
  }));

  const pdfRelatorio = await generateRelatorioPdf({
    codigo_relatorio: rel.codigo_relatorio,
    protocolo,
    tipo_servico: rel.tipo_servico as "DEJEM" | "DELEGADA",
    numero_escala: rel.numero_escala ?? "",
    opm: rel.opm ?? "",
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
    mapa_forca: (rel as { mapa_forca?: string | null }).mapa_forca ?? null,
    protocolo_resultado: (rel as { protocolo_resultado?: string | null }).protocolo_resultado ?? null,
    sicoordop_indisponivel: !!(rel as { sicoordop_indisponivel?: boolean }).sicoordop_indisponivel,
    processo_sei: rel.processo_sei ?? null,
    chefe_escala_posto: rel.chefe_escala_posto ?? "",
    chefe_escala_nome: rel.chefe_escala_nome ?? "",
    enviado_em: rel.enviado_em ?? new Date().toISOString(),
    equipe: equipeNorm,
    distribuicao: (distribuicao ?? []).map((item) => ({
      viatura: item.viatura ?? "",
      equipe: item.equipe ?? "",
      local: item.local ?? "",
      tipo_equipe: item.tipo_equipe === "MOTOS" ? "MOTOS" : "VIATURA_4_RODAS",
      grupo_equipe: item.grupo_equipe ?? null,
    })),
    qr_png: qrPng,
  });

  // Ao regerar, mescla com a escala original e re-carimba os AUSENTES.
  // Assinaturas não são persistidas, então a versão regerada não terá assinaturas visíveis.
  const escalaInfo = rel.numero_escala
    ? await fetchEscalaInfo(rel.numero_escala, (rel as { escala_upload_path?: string | null }).escala_upload_path ?? null)
    : null;
  const merged = await mergeEscalaWithRelatorio({
    escalaBytes: escalaInfo?.bytes ?? null,
    relatorioBytes: pdfRelatorio,
    chefeAssinaturaPng: null,
    ausentes: equipeNorm
      .filter((m) => m.ausente)
      .map((m) => ({ re: m.re, nome: m.nome })),
  });
  const pdfBytes = merged.bytes;

  const path = `${rel.codigo_relatorio}.pdf`;
  const { error: upErr } = await supabaseAdmin.storage
    .from("relatorios_pdf")
    .upload(path, pdfBytes, { contentType: "application/pdf", upsert: true });
  if (upErr) throw new Error(`Falha ao salvar PDF: ${upErr.message}`);

  await supabaseAdmin
    .from("anexos")
    .delete()
    .eq("relatorio_id", relatorioId)
    .eq("tipo_arquivo", "relatorio_pdf");

  const { error: anErr } = await supabaseAdmin.from("anexos").insert({
    relatorio_id: relatorioId,
    tipo_arquivo: "relatorio_pdf",
    caminho_storage: path,
  });
  if (anErr) throw new Error(`Falha ao registrar anexo: ${anErr.message}`);

  // Item 9 — trilha de integridade do PDF: hash + versão + timestamp.
  const hashBuf = await crypto.subtle.digest("SHA-256", pdfBytes as BufferSource);
  const pdfSha256 = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const versaoAtual = typeof rel.pdf_versao === "number" ? rel.pdf_versao : 1;
  const hashAnterior = (rel as { pdf_sha256?: string | null }).pdf_sha256 ?? null;
  const mudouHash = hashAnterior !== null && hashAnterior !== pdfSha256;
  await supabaseAdmin
    .from("relatorios")
    .update({
      pdf_sha256: pdfSha256,
      pdf_versao: mudouHash ? versaoAtual + 1 : Math.max(versaoAtual, 1),
      pdf_regerado_em: new Date().toISOString(),
    })
    .eq("id", relatorioId);

  const { data: signed, error: sErr } = await supabaseAdmin.storage
    .from("relatorios_pdf")
    .createSignedUrl(path, 300);
  if (sErr) throw new Error(`Falha ao gerar URL: ${sErr.message}`);

  return {
    codigo: rel.codigo_relatorio,
    protocolo,
    path,
    signed_url: signed.signedUrl,
    pdf_sha256: pdfSha256,
    pdf_versao: mudouHash ? versaoAtual + 1 : Math.max(versaoAtual, 1),
  };
}
