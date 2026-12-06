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

// ---- Pastas lembradas por subgrupo (guardadas no navegador deste computador) ----
const DB = "pastas-escalas";
const STORE = "vinculos";
function abrirDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrirDb();
  return new Promise((res, rej) => {
    const req = fn(db.transaction(STORE, modo).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
/** Chave = unidade + subgrupo, para não misturar batalhões no mesmo computador. */
export const chavePasta = (unidade: string, grupo: string) => `${unidade}:${grupo}`;
export async function pastaLembrada(chave: string): Promise<DirHandle | null> {
  try { return ((await tx("readonly", (s) => s.get(chave))) as DirHandle | undefined) ?? null; } catch { return null; }
}
export async function lembrarPasta(chave: string, dir: DirHandle): Promise<void> {
  await tx("readwrite", (s) => s.put(dir, chave));
}
export async function esquecerPasta(chave: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(chave));
}
/** Pede (ou confirma) acesso à pasta lembrada; exige clique do usuário. */
export async function permitirPasta(dir: DirHandle): Promise<boolean> {
  const h = dir as unknown as { queryPermission?: (o: object) => Promise<string>; requestPermission?: (o: object) => Promise<string> };
  try {
    if ((await h.queryPermission?.({ mode: "read" })) === "granted") return true;
    return (await h.requestPermission?.({ mode: "read" })) === "granted";
  } catch { return false; }
}
