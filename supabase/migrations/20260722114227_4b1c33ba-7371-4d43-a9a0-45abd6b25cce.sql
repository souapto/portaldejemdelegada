
CREATE TABLE public.escalas_parse_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  escala_id UUID NULL REFERENCES public.escalas(id) ON DELETE SET NULL,
  codigo TEXT NULL,
  quantidade_esperada INT NULL,
  quantidade_extraida INT NOT NULL DEFAULT 0,
  arquivo_nome TEXT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  detalhes JSONB NULL,
  revisado BOOLEAN NOT NULL DEFAULT false,
  revisado_em TIMESTAMPTZ NULL,
  revisado_por UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX escalas_parse_log_status_idx ON public.escalas_parse_log(status, revisado, created_at DESC);
CREATE INDEX escalas_parse_log_codigo_idx ON public.escalas_parse_log(codigo);

GRANT SELECT, UPDATE ON public.escalas_parse_log TO authenticated;
GRANT ALL ON public.escalas_parse_log TO service_role;

ALTER TABLE public.escalas_parse_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins podem ler logs de parse"
  ON public.escalas_parse_log
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem marcar logs como revisados"
  ON public.escalas_parse_log
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));
