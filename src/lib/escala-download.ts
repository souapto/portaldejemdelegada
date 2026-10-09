export type ArquivoEscala = { id: string; storage_path: string; nome_arquivo: string };

export async function baixarArquivosEscala(
  arquivos: ArquivoEscala[],
  obterPdf: (arquivo: ArquivoEscala) => Promise<Blob>,
  salvar: (blob: Blob, nome: string) => void,
  progresso: (concluidos: number) => void,
) {
  const falhas: ArquivoEscala[] = [];
  let concluidos = 0;
  // Sequential saves keep memory bounded and preserve a separate download per PDF.
  for (const arquivo of arquivos) {
    try {
      const blob = await obterPdf(arquivo);
      if (await blob.slice(0, 5).text() !== "%PDF-") throw new Error("PDF inválido");
      salvar(blob, arquivo.nome_arquivo);
    } catch {
      falhas.push(arquivo);
    }
    progresso(++concluidos);
  }
  return falhas;
}

export function salvarPdfSeparado(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}