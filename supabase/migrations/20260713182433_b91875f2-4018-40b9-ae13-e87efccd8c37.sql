
ALTER TABLE public.relatorios ALTER COLUMN codigo_relatorio DROP DEFAULT;

ALTER TABLE public.relatorios
  ADD COLUMN IF NOT EXISTS tipo_servico text,
  ADD COLUMN IF NOT EXISTS chefe_escala_posto text,
  ADD COLUMN IF NOT EXISTS chefe_escala_nome text,
  ADD COLUMN IF NOT EXISTS coordenador_posto text,
  ADD COLUMN IF NOT EXISTS coordenador_nome text,
  ADD COLUMN IF NOT EXISTS enviado_em timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.relatorios ALTER COLUMN usuario_id DROP NOT NULL;

ALTER TABLE public.relatorios DROP CONSTRAINT IF EXISTS relatorios_tipo_servico_check;
ALTER TABLE public.relatorios ADD CONSTRAINT relatorios_tipo_servico_check CHECK (tipo_servico IN ('DJEM','DELEGADA'));

CREATE SEQUENCE IF NOT EXISTS public.relatorio_codigo_djem_seq;
CREATE SEQUENCE IF NOT EXISTS public.relatorio_codigo_del_seq;
GRANT USAGE ON SEQUENCE public.relatorio_codigo_djem_seq TO anon, authenticated;
GRANT USAGE ON SEQUENCE public.relatorio_codigo_del_seq TO anon, authenticated;

DROP FUNCTION IF EXISTS public.gerar_codigo_relatorio();
CREATE OR REPLACE FUNCTION public.gerar_codigo_relatorio(_tipo text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefixo text;
  numero bigint;
BEGIN
  IF _tipo = 'DJEM' THEN
    prefixo := 'DJEM';
    numero := nextval('public.relatorio_codigo_djem_seq');
  ELSIF _tipo = 'DELEGADA' THEN
    prefixo := 'DEL';
    numero := nextval('public.relatorio_codigo_del_seq');
  ELSE
    RAISE EXCEPTION 'tipo inválido: %', _tipo;
  END IF;
  RETURN prefixo || '-' || to_char(now(), 'YYYY') || '-' || lpad(numero::text, 6, '0');
END;
$$;

GRANT EXECUTE ON FUNCTION public.gerar_codigo_relatorio(text) TO anon, authenticated;

GRANT INSERT ON public.relatorios TO anon;
GRANT INSERT ON public.equipe TO anon;
GRANT INSERT ON public.distribuicao TO anon;
GRANT INSERT ON public.anexos TO anon;

DROP POLICY IF EXISTS "Público pode inserir relatórios" ON public.relatorios;
CREATE POLICY "Público pode inserir relatórios"
  ON public.relatorios FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Público pode inserir equipe" ON public.equipe;
CREATE POLICY "Público pode inserir equipe"
  ON public.equipe FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Público pode inserir distribuição" ON public.distribuicao;
CREATE POLICY "Público pode inserir distribuição"
  ON public.distribuicao FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Público pode inserir anexos" ON public.anexos;
CREATE POLICY "Público pode inserir anexos"
  ON public.anexos FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Público pode enviar escala assinada" ON storage.objects;
CREATE POLICY "Público pode enviar escala assinada"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'escalas_assinadas'
    AND (storage.foldername(name))[1] = 'public'
  );
