
-- 1.1 Remover exposição pública total da tabela relatorios
-- A consulta pública por protocolo continua funcionando porque é feita
-- via server function com supabaseAdmin (bypass RLS controlado).
DROP POLICY IF EXISTS "Consulta pública de relatório por protocolo" ON public.relatorios;

-- 1.2 Remover policy que permitia anon fazer upload em escalas_assinadas
DROP POLICY IF EXISTS "Público pode enviar escala assinada" ON storage.objects;

-- 1.3 Restringir EXECUTE de funções administrativas SECURITY DEFINER.
-- Elas continuam com has_role() interno, mas não devem estar expostas a anon.
REVOKE EXECUTE ON FUNCTION public.admin_estatisticas_totais(text, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_estatisticas_por_mes(text, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_estatisticas_por_opm(text, text, text, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_contagem_relatorios_por_usuario() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_limpar_logs_antigos(integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_estatisticas_totais(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_estatisticas_por_mes(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_estatisticas_por_opm(text, text, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_contagem_relatorios_por_usuario() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_limpar_logs_antigos(integer) TO authenticated;

-- Também revogar acesso público às funções internas de negócio
REVOKE EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.gerar_protocolo() FROM PUBLIC, anon;
