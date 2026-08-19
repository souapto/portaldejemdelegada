/**
 * Memória local (cache do navegador) dos telefones já informados.
 * Guarda por RE, para que o policial não precise digitar o telefone
 * novamente a cada relatório no mesmo dispositivo.
 */

const KEY = "pmesp:telefones-por-re";
const KEY_ULTIMO = "pmesp:telefone-encarregado";

type Mapa = Record<string, string>;

function isBrowser() {
  return typeof window !== "undefined" && !!window.localStorage;
}

export function lerTelefones(): Mapa {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Mapa) : {};
  } catch {
    return {};
  }
}

export function telefoneSalvoPorRe(re?: string | null): string {
  const chave = (re || "").replace(/\D/g, "").trim();
  if (!chave) return "";
  return lerTelefones()[chave] ?? "";
}

export function ultimoTelefoneEncarregado(): string {
  if (!isBrowser()) return "";
  try {
    return window.localStorage.getItem(KEY_ULTIMO) ?? "";
  } catch {
    return "";
  }
}

export function salvarTelefone(re: string | null | undefined, telefone: string, opts?: { encarregado?: boolean }) {
  if (!isBrowser()) return;
  const numero = (telefone || "").trim();
  if (numero.replace(/\D/g, "").length < 10) return;
  const chave = (re || "").replace(/\D/g, "").trim();
  try {
    if (chave) {
      const mapa = lerTelefones();
      mapa[chave] = numero;
      window.localStorage.setItem(KEY, JSON.stringify(mapa));
    }
    if (opts?.encarregado) {
      window.localStorage.setItem(KEY_ULTIMO, numero);
    }
  } catch {
    /* storage cheio / indisponível — ignora */
  }
}
