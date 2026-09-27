ALTER TABLE public.relatorios
  ADD COLUMN IF NOT EXISTS baixado_em timestamptz;

COMMENT ON COLUMN public.relatorios.baixado_em IS
  'Primeiro download administrativo do PDF; usado para filtros e indicadores sem varrer o histórico de auditoria.';

UPDATE public.relatorios AS r
SET baixado_em = downloads.primeiro_download
FROM (
  SELECT relatorio_id, min(criado_em) AS primeiro_download
  FROM public.admin_auditoria
  WHERE relatorio_id IS NOT NULL
    AND acao IN ('baixar_relatorio_pdf', 'baixar_zip_relatorios')
  GROUP BY relatorio_id
) AS downloads
WHERE r.id = downloads.relatorio_id
  AND r.baixado_em IS NULL;

CREATE INDEX IF NOT EXISTS idx_relatorios_unidade_baixado_em
  ON public.relatorios (unidade_id, baixado_em);