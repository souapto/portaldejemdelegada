
-- Grants para o Data API (PostgREST) — sem eles as políticas RLS não são suficientes.
-- relatorios: autenticado gerencia próprios; anon pode inserir (submissão pública já prevista nas policies).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.relatorios TO authenticated;
GRANT INSERT ON public.relatorios TO anon;
GRANT ALL ON public.relatorios TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipe TO authenticated;
GRANT INSERT ON public.equipe TO anon;
GRANT ALL ON public.equipe TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.distribuicao TO authenticated;
GRANT INSERT ON public.distribuicao TO anon;
GRANT ALL ON public.distribuicao TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.anexos TO authenticated;
GRANT INSERT ON public.anexos TO anon;
GRANT ALL ON public.anexos TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- Permitir que anon execute o RPC de geração de código (o formulário é público).
GRANT EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO anon, authenticated;
