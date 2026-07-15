
CREATE TABLE public.dejem_subtipos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  ordem int NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT ON public.dejem_subtipos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.dejem_subtipos TO authenticated;
GRANT ALL ON public.dejem_subtipos TO service_role;

ALTER TABLE public.dejem_subtipos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Todos podem ler subtipos ativos"
  ON public.dejem_subtipos FOR SELECT
  USING (ativo = true OR public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admin gerencia subtipos"
  ON public.dejem_subtipos FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

INSERT INTO public.dejem_subtipos (nome, ordem) VALUES
  ('FÓRUM', 1),
  ('OPERAÇÕES', 2),
  ('ESCOLAR 2ºCIA', 3),
  ('ÉDEN', 4),
  ('3°CIA', 5),
  ('OUTROS', 99)
ON CONFLICT (nome) DO NOTHING;

ALTER TABLE public.relatorios ADD COLUMN IF NOT EXISTS dejem_subtipo text;
