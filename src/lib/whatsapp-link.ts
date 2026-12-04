/**
 * Monta o link de uma conversa direta no WhatsApp a partir do telefone
 * informado na escala.
 *
 * Os telefones chegam formatados ("(15) 99138-3983") e nem sempre trazem
 * o código do país, então a normalização garante o prefixo 55 do Brasil.
 */

const PAIS = "55";

/** Mantém apenas os dígitos de um telefone digitado à mão. */
export function somenteDigitos(telefone: string | null | undefined): string {
  return (telefone ?? "").replace(/\D/g, "");
}

/**
 * Retorna o endereço da conversa no WhatsApp, ou null quando o número é
 * curto demais para existir (mesma régua usada na validação do relatório).
 */
export function linkWhatsapp(telefone: string | null | undefined): string | null {
  const digitos = somenteDigitos(telefone);
  if (digitos.length < 10) return null;

  const jaTemCodigoDoPais = digitos.length >= 12 && digitos.startsWith(PAIS);
  const numero = jaTemCodigoDoPais ? digitos : `${PAIS}${digitos}`;

  return `https://wa.me/${numero}`;
}
