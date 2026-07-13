
ALTER TABLE public.relatorios ALTER COLUMN protocolo SET DEFAULT public.gerar_protocolo();

REVOKE EXECUTE ON FUNCTION public.gerar_protocolo() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_protocolo_on_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notificar_novo_relatorio() FROM PUBLIC, anon, authenticated;
