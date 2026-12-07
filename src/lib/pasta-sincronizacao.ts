// Classificação dos PDFs de uma pasta local frente às escalas já cadastradas.
// Usado pela sincronização semi-automática (conferência um a um).

export type SituacaoArquivoPasta = "nova" | "atualizacao" | "cadastrada";

export interface EscalaExistente {
  codigo: string;
  nome_arquivo: string;
  tamanho_bytes?: number | null;
}

export function classificarArquivoPasta(
  nome: string,
  codigo: string | null,
  existentes: EscalaExistente[],
  tamanho?: number,
): SituacaoArquivoPasta {
  const norm = (s: string) => s.normalize("NFC").trim().toLocaleLowerCase("pt-BR");
  if (existentes.some((e) => norm(e.nome_arquivo) === norm(nome))) return "cadastrada";
  // Mesmo arquivo enviado com outro nome (ex.: renomeado para o padrão no envio).
  if (tamanho != null && existentes.some((e) => e.tamanho_bytes === tamanho && (!codigo || e.codigo === codigo))) return "cadastrada";
  if (codigo && existentes.some((e) => e.codigo === codigo)) return "atualizacao";
  return "nova";
}

export function tipoProvavelDoNome(nome: string): "DEJEM" | "DELEGADA" {
  return /DELEGADA|OPERA[CÇ]/i.test(nome) ? "DELEGADA" : "DEJEM";
}

// Pasta escolhida pelo usuário (File System Access API — Chrome/Edge no computador).
type DirHandle = {
  name: string;
  values: () => AsyncIterable<DirHandle | { kind: "file"; name: string; getFile: () => Promise<File> }>;
  kind: "directory";
  getDirectoryHandle: (n: string, o?: { create?: boolean }) => Promise<DirHandle>;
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
  return (await listarArquivosPdfsDaPasta(dir)).map((item) => item.file);
}

/** Mantém o nome original do PDF e o caminho separado para a conferência. */
/** Mês (1-12) e ano indicados pelo nome de uma pasta, ou null se não for pasta mensal. */
export function mesDaPasta(nome: string): { mes: number; ano: number | null } | null {
  const n = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const anoM = n.match(/\b(?:19|20)\d{2}\b/);
  const ano = anoM ? Number(anoM[0]) : null;
  const palavras = n.split(/[^a-z0-9]+/).filter(Boolean);
  const nomes = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  for (let i = 0; i < 12; i++) {
    if (palavras.includes(nomes[i]) || palavras.includes(nomes[i].slice(0, 3))) return { mes: i + 1, ano };
  }
  if (/^(?:0?[1-9]|1[0-2])$/.test(n.trim())) return { mes: Number(n), ano };
  return null;
}

/** Só o mês atual: pastas de outros meses (ou anos) são ignoradas. */
export function pastaForaDoMesAtual(nome: string, hoje = new Date()): boolean {
  const m = mesDaPasta(nome);
  if (!m) return false;
  if (m.ano !== null && m.ano !== hoje.getFullYear()) return true;
  return m.mes !== hoje.getMonth() + 1;
}

export async function listarArquivosPdfsDaPasta(dir: DirHandle, opcoes: { somenteMesAtual?: boolean } = {}): Promise<{ file: File; caminho: string }[]> {
  const out: { file: File; caminho: string }[] = [];
  async function visitar(pasta: DirHandle, caminho: string) {
    for await (const entry of pasta.values()) {
      if (entry.kind === "directory") {
        if (opcoes.somenteMesAtual && pastaForaDoMesAtual(entry.name)) continue;
        await visitar(entry, `${caminho}/${entry.name}`);
      }
      else if (/\.pdf$/i.test(entry.name)) out.push({ file: await entry.getFile(), caminho });
    }
  }
  await visitar(dir, dir.name);
  return out.sort((a, b) => b.file.lastModified - a.file.lastModified);
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const normalizarPasta = (nome: string) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Resolve primeiro o destino; nenhum PDF é baixado se a data/pasta for ambígua. */
export async function pastaDoMes(dir: DirHandle, dataServico: string | null): Promise<{ nome: string; obter: () => Promise<DirHandle> }> {
  const partes = dataServico?.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
  const ano = Number(partes?.[1]);
  const mes = Number(partes?.[2]);
  const dia = Number(partes?.[3]);
  const nomeMes = MESES[mes - 1];
  if (!nomeMes || dia < 1 || dia > new Date(Date.UTC(ano, mes, 0)).getUTCDate()) {
    throw new Error("Data do serviço inválida; não foi possível identificar a pasta do mês.");
  }
  const nomeNormalizado = normalizarPasta(nomeMes);
  const corresponde = (nome: string) => {
    const n = normalizarPasta(nome);
    const anoNome = n.match(/\b(?:19|20)\d{2}\b/);
    if (anoNome && Number(anoNome[0]) !== ano) return false;
    const palavras = n.split(/[^a-z0-9]+/).filter(Boolean);
    return palavras.includes(nomeNormalizado) || palavras.includes(nomeNormalizado.slice(0, 3)) ||
      /^(?:0?[1-9]|1[0-2])$/.test(n.trim()) && Number(n) === mes;
  };
  // Aceita também quando a pasta mensal já foi escolhida anteriormente.
  if (corresponde(dir.name)) return { nome: dir.name, obter: async () => dir };
  const candidatas: DirHandle[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind === "directory" && corresponde(entry.name)) candidatas.push(entry);
  }
  const comAno = candidatas.filter((p) => p.name.includes(String(ano)));
  const opcoes = comAno.length ? comAno : candidatas;
  if (opcoes.length > 1) throw new Error(`Há mais de uma pasta de ${nomeMes}; escolha a pasta mensal desejada em Trocar.`);
  const existente = opcoes[0];
  if (existente) return { nome: `${dir.name}/${existente.name}`, obter: async () => existente };
  return { nome: `${dir.name}/${nomeMes}`, obter: () => dir.getDirectoryHandle(nomeMes, { create: true }) };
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
export async function permitirPasta(dir: DirHandle, mode: "read" | "readwrite" = "read"): Promise<boolean> {
  const h = dir as unknown as { queryPermission?: (o: object) => Promise<string>; requestPermission?: (o: object) => Promise<string> };
  try {
    if ((await h.queryPermission?.({ mode })) === "granted") return true;
    return (await h.requestPermission?.({ mode })) === "granted";
  } catch { return false; }
}
