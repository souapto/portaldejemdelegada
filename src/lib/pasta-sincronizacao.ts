// Classificação dos PDFs de uma pasta local frente às escalas já cadastradas.
// Usado pela sincronização semi-automática (conferência um a um).

export type SituacaoArquivoPasta = "nova" | "atualizacao" | "cadastrada";

export interface EscalaExistente {
  codigo: string;
  nome_arquivo: string;
}

export function classificarArquivoPasta(
  nome: string,
  codigo: string | null,
  existentes: EscalaExistente[],
): SituacaoArquivoPasta {
  const norm = (s: string) => s.normalize("NFC").trim().toLocaleLowerCase("pt-BR");
  if (existentes.some((e) => norm(e.nome_arquivo) === norm(nome))) return "cadastrada";
  if (codigo && existentes.some((e) => e.codigo === codigo)) return "atualizacao";
  return "nova";
}

export function tipoProvavelDoNome(nome: string): "DEJEM" | "DELEGADA" {
  return /DELEGADA|OPERA[CÇ]/i.test(nome) ? "DELEGADA" : "DEJEM";
}

// Pasta escolhida pelo usuário (File System Access API — Chrome/Edge no computador).
type DirHandle = {
  name: string;
  values: () => AsyncIterable<{ kind: "file" | "directory"; name: string; getFile?: () => Promise<File> }>;
  getFileHandle: (n: string, o?: { create?: boolean }) => Promise<{ createWritable: () => Promise<{ write: (d: Blob) => Promise<void>; close: () => Promise<void> }> }>;
};

export function pastaSuportada(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export async function escolherPasta(modo: "read" | "readwrite"): Promise<DirHandle | null> {
  const w = window as unknown as { showDirectoryPicker: (o: { mode: string }) => Promise<DirHandle> };
  try {
    return await w.showDirectoryPicker({ mode: modo });
  } catch {
    return null; // usuário cancelou
  }
}

export async function listarPdfsDaPasta(dir: DirHandle): Promise<File[]> {
  const out: File[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind === "file" && /\.pdf$/i.test(entry.name) && entry.getFile) out.push(await entry.getFile());
  }
  return out.sort((a, b) => b.lastModified - a.lastModified);
}

export async function gravarNaPasta(dir: DirHandle, nome: string, blob: Blob): Promise<void> {
  const fh = await dir.getFileHandle(nome, { create: true });
  const w = await fh.createWritable();
  await w.write(blob);
  await w.close();
}

export type PastaLocal = DirHandle;
