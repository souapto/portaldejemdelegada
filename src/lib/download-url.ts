// Dispara download/abertura de uma URL sem cair no bloqueio de pop-ups
// que ocorre quando `window.open` é chamado após um `await` (fora do
// gesto original do usuário). Um clique programático em <a download>
// não é tratado como pop-up pelos navegadores.
export function abrirUrlDownload(url: string, filename?: string) {
  try {
    const a = document.createElement("a");
    a.href = url;
    if (filename) a.download = filename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // fallback — pode ser bloqueado, mas melhor do que nada
    window.location.href = url;
  }
}
