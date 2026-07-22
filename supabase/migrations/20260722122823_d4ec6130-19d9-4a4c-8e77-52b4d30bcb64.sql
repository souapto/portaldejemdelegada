
ALTER TABLE public.relatorios
  ADD COLUMN IF NOT EXISTS pdf_sha256 text,
  ADD COLUMN IF NOT EXISTS pdf_versao integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pdf_regerado_em timestamptz,
  ADD COLUMN IF NOT EXISTS pdf_regerado_por uuid,
  ADD COLUMN IF NOT EXISTS data_suspeita boolean NOT NULL DEFAULT false;

-- Bloqueia RE duplicado dentro do mesmo relatório (ignora RE vazio)
CREATE UNIQUE INDEX IF NOT EXISTS equipe_relatorio_re_unique
  ON public.equipe (relatorio_id, re)
  WHERE re IS NOT NULL AND btrim(re) <> '';
