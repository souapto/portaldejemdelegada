DROP POLICY IF EXISTS "Público pode inserir relatórios" ON public.relatorios;
DROP POLICY IF EXISTS "Público pode inserir equipe" ON public.equipe;
DROP POLICY IF EXISTS "Público pode inserir distribuição" ON public.distribuicao;
DROP POLICY IF EXISTS "Público pode inserir anexos" ON public.anexos;

REVOKE INSERT ON public.relatorios FROM anon;
REVOKE INSERT ON public.equipe FROM anon;
REVOKE INSERT ON public.distribuicao FROM anon;
REVOKE INSERT ON public.anexos FROM anon;

REVOKE EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;