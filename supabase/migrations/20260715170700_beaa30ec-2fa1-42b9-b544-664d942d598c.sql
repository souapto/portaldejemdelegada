
CREATE TABLE public.escala_grupos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.escala_grupos TO authenticated;
GRANT ALL ON public.escala_grupos TO service_role;

ALTER TABLE public.escala_grupos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin gerencia grupos de escalas"
  ON public.escala_grupos
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Autenticados leem grupos ativos"
  ON public.escala_grupos
  FOR SELECT
  TO authenticated
  USING (ativo = true OR public.has_role(auth.uid(), 'administrador'::app_role));

ALTER TABLE public.escalas
  ADD COLUMN grupo_id uuid REFERENCES public.escala_grupos(id) ON DELETE SET NULL;

CREATE INDEX idx_escalas_grupo_id ON public.escalas(grupo_id);

INSERT INTO public.escala_grupos (nome, ordem) VALUES
  ('FÓRUM', 10),
  ('OPERAÇÕES', 20),
  ('ESCOLAR 2ª CIA', 30),
  ('ÉDEN', 40),
  ('3ª CIA P', 50),
  ('SALA DE OPERAÇÕES', 60);
