
ALTER TABLE public.relatorios DROP CONSTRAINT IF EXISTS relatorios_tipo_servico_check;
UPDATE public.relatorios SET tipo_servico = 'DEJEM' WHERE tipo_servico = 'DJEM';
UPDATE public.relatorios SET codigo_relatorio = 'DEJEM' || substring(codigo_relatorio from 5) WHERE codigo_relatorio LIKE 'DJEM%';
ALTER TABLE public.relatorios ADD CONSTRAINT relatorios_tipo_servico_check CHECK (tipo_servico IN ('DEJEM','DELEGADA'));

CREATE OR REPLACE FUNCTION public.gerar_codigo_relatorio(_tipo text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefixo text;
  numero bigint;
  ano text := to_char(now(), 'YYYY');
BEGIN
  IF _tipo = 'DEJEM' THEN
    prefixo := 'DEJEM';
    numero := nextval('public.relatorio_codigo_djem_seq');
  ELSIF _tipo = 'DELEGADA' THEN
    prefixo := 'DEL';
    numero := nextval('public.relatorio_codigo_delegada_seq');
  ELSE
    RAISE EXCEPTION 'Tipo de serviço inválido: %', _tipo;
  END IF;
  RETURN prefixo || '-' || ano || '-' || lpad(numero::text, 6, '0');
END;
$$;
