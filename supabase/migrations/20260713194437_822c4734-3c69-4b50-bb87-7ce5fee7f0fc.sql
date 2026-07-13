GRANT INSERT ON public.relatorios TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.relatorios TO authenticated;
GRANT ALL ON public.relatorios TO service_role;

GRANT INSERT ON public.equipe TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipe TO authenticated;
GRANT ALL ON public.equipe TO service_role;

GRANT INSERT ON public.distribuicao TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.distribuicao TO authenticated;
GRANT ALL ON public.distribuicao TO service_role;

GRANT INSERT ON public.anexos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.anexos TO authenticated;
GRANT ALL ON public.anexos TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;