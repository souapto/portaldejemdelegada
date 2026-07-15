CREATE TABLE public.escalas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  codigo TEXT NOT NULL,
  tipo TEXT,
  nome_arquivo TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  tamanho_bytes BIGINT,
  enviado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_escalas_codigo_enviado_em ON public.escalas (codigo, enviado_em DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.escalas TO authenticated;
GRANT ALL ON public.escalas TO service_role;

ALTER TABLE public.escalas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins podem gerenciar escalas"
ON public.escalas FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));
