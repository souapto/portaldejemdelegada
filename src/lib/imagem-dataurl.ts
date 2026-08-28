/** Converte um arquivo de imagem em data URL, reduzindo o tamanho quando necessário. */

const MAX_BYTES = 500 * 1024;

function lerComoDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Imagem inválida ou corrompida."));
    img.src = src;
  });
}

/**
 * Lê a imagem no navegador e devolve um data URL pronto para salvar.
 * Vetores (SVG) e ícones (ICO) são enviados como estão; rasters grandes
 * são redimensionados para caber no limite do banco.
 */
export async function prepararImagemDataUrl(file: File, maxLado = 512): Promise<string> {
  const nome = file.name.toLowerCase();
  const original = await lerComoDataUrl(file);

  const vetorOuIcone =
    file.type === "image/svg+xml" ||
    nome.endsWith(".svg") ||
    nome.endsWith(".ico") ||
    file.type === "image/x-icon" ||
    file.type === "image/vnd.microsoft.icon";

  if (vetorOuIcone) {
    if (original.length > MAX_BYTES * 2) {
      throw new Error("Imagem muito grande. Escolha um arquivo de até 500 KB.");
    }
    return original;
  }

  const img = await carregarImagem(original);
  const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
  const largura = Math.max(1, Math.round(img.width * escala));
  const altura = Math.max(1, Math.round(img.height * escala));

  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) return original;
  ctx.drawImage(img, 0, 0, largura, altura);

  let saida = canvas.toDataURL("image/png");
  if (saida.length > MAX_BYTES) {
    saida = canvas.toDataURL("image/jpeg", 0.85);
  }
  if (saida.length > MAX_BYTES) {
    saida = canvas.toDataURL("image/jpeg", 0.6);
  }
  if (saida.length > MAX_BYTES * 2) {
    throw new Error("Imagem muito grande. Escolha um arquivo menor.");
  }
  return saida;
}
