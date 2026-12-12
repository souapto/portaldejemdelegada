// Identificador estável por navegador ("mesmo aparelho + mesmo navegador").
// Guardado em localStorage e em cookie; se ambos falharem, vale na sessão.

const KEY = "portal:device_id";
const COOKIE = "portal_device_id";
let memoria: string | null = null;

function randomId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function lerCookie(): string | null {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([0-9a-f]{8,128})`));
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function gravar(id: string) {
  try { window.localStorage.setItem(KEY, id); } catch { /* bloqueado */ }
  try {
    document.cookie = `${COOKIE}=${id}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch { /* bloqueado */ }
}

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  let id: string | null = null;
  try { id = window.localStorage.getItem(KEY); } catch { id = null; }
  id = id || lerCookie() || memoria || randomId();
  memoria = id;
  gravar(id);
  return id;
}

/** Retorna versão curta para exibição ao admin (últimos 8 chars). */
export function shortDeviceId(id: string | null | undefined): string {
  if (!id) return "—";
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}
