// Device fingerprint simples e estável por navegador.
// Não é anti-fraude criptográfico: é um identificador razoável para "mesmo
// aparelho + mesmo navegador". Fica persistido em localStorage.

const KEY = "portal:device_id";

function randomId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id) {
      id = randomId();
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

/** Retorna versão curta para exibição ao admin (últimos 8 chars). */
export function shortDeviceId(id: string | null | undefined): string {
  if (!id) return "—";
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}
