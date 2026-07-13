
-- Fix search_path in gerar_codigo_relatorio
CREATE OR REPLACE FUNCTION public.gerar_codigo_relatorio()
RETURNS TEXT
LANGUAGE SQL
VOLATILE
SET search_path = public
AS $$
  SELECT 'REL-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.relatorio_codigo_seq')::text, 6, '0');
$$;

-- Restringir execução das funções SECURITY DEFINER
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE ALL ON FUNCTION public.gerar_codigo_relatorio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gerar_codigo_relatorio() TO authenticated;
