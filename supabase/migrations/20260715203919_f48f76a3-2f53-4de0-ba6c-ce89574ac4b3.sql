CREATE TABLE public.relatorio_rascunhos (
  numero_escala text PRIMARY KEY,
  payload jsonb NOT NULL,
  etapa integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.relatorio_rascunhos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.relatorio_rascunhos TO authenticated;
GRANT ALL ON public.relatorio_rascunhos TO service_role;

ALTER TABLE public.relatorio_rascunhos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Rascunhos: leitura pública por chave"
  ON public.relatorio_rascunhos FOR SELECT
  USING (true);

CREATE POLICY "Rascunhos: inserção pública"
  ON public.relatorio_rascunhos FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Rascunhos: atualização pública"
  ON public.relatorio_rascunhos FOR UPDATE
  USING (true) WITH CHECK (true);

CREATE POLICY "Rascunhos: exclusão pública"
  ON public.relatorio_rascunhos FOR DELETE
  USING (true);

CREATE OR REPLACE FUNCTION public.tocar_rascunho_atualizado_em()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rascunho_atualizado_em
  BEFORE UPDATE ON public.relatorio_rascunhos
  FOR EACH ROW EXECUTE FUNCTION public.tocar_rascunho_atualizado_em();

CREATE INDEX idx_rascunho_atualizado_em ON public.relatorio_rascunhos(atualizado_em DESC);