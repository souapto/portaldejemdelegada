-- Renomeia a sequência antiga para o nome esperado pela função gerar_codigo_relatorio.
-- Preserva o contador atual (nextval continua de onde parou).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'S' AND n.nspname = 'public' AND c.relname = 'relatorio_codigo_del_seq'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'S' AND n.nspname = 'public' AND c.relname = 'relatorio_codigo_delegada_seq'
  ) THEN
    EXECUTE 'ALTER SEQUENCE public.relatorio_codigo_del_seq RENAME TO relatorio_codigo_delegada_seq';
  END IF;
END $$;

-- Garante que a sequência exista mesmo em bancos onde a antiga não estava presente.
CREATE SEQUENCE IF NOT EXISTS public.relatorio_codigo_delegada_seq;

-- Permissões de uso para a função SECURITY DEFINER (owner = postgres) e admin.
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.relatorio_codigo_delegada_seq TO service_role;