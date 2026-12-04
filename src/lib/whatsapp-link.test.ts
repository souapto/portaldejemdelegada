import { test } from "node:test";
import { deepStrictEqual } from "node:assert";
import { linkWhatsapp, somenteDigitos } from "./whatsapp-link";

test("monta a conversa com o código do país a partir do telefone com DDD", () => {
  deepStrictEqual(linkWhatsapp("(15) 99138-3983"), "https://wa.me/5515991383983");
});

test("não duplica o código quando o telefone já traz 55", () => {
  deepStrictEqual(linkWhatsapp("5515991383983"), "https://wa.me/5515991383983");
});

test("aceita telefone fixo com DDD", () => {
  deepStrictEqual(linkWhatsapp("(11) 3374-4227"), "https://wa.me/551133744227");
});

test("recusa telefone sem DDD", () => {
  deepStrictEqual(linkWhatsapp("99138-3983"), null);
});

test("recusa telefone vazio", () => {
  deepStrictEqual(linkWhatsapp(null), null);
  deepStrictEqual(linkWhatsapp(""), null);
});

test("mantém apenas dígitos na normalização", () => {
  deepStrictEqual(somenteDigitos("(15) 99148-1149"), "15991481149");
});
