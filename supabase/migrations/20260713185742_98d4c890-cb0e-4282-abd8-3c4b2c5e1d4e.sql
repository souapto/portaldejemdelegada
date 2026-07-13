
GRANT INSERT ON public.relatorios TO anon, authenticated;
GRANT INSERT ON public.equipe TO anon, authenticated;
GRANT INSERT ON public.distribuicao TO anon, authenticated;
GRANT INSERT ON public.anexos TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.relatorios TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.equipe TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.distribuicao TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.anexos TO authenticated;
GRANT ALL ON public.relatorios TO service_role;
GRANT ALL ON public.equipe TO service_role;
GRANT ALL ON public.distribuicao TO service_role;
GRANT ALL ON public.anexos TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.relatorio_codigo_djem_seq TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.relatorio_codigo_del_seq TO anon, authenticated;
