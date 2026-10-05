ALTER TABLE public.distribuicao
  ADD COLUMN ordem integer NOT NULL DEFAULT 0;

CREATE INDEX distribuicao_relatorio_ordem_idx
  ON public.distribuicao (relatorio_id, ordem);

COMMENT ON COLUMN public.distribuicao.ordem IS 'Ordem visual das viaturas ou motos no relatório e no PDF.';