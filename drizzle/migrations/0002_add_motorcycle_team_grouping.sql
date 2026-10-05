ALTER TABLE public.distribuicao
  ADD COLUMN tipo_equipe text NOT NULL DEFAULT 'VIATURA_4_RODAS',
  ADD COLUMN grupo_equipe uuid;

ALTER TABLE public.distribuicao
  ADD CONSTRAINT distribuicao_tipo_equipe_check
  CHECK (tipo_equipe IN ('VIATURA_4_RODAS', 'MOTOS'));

CREATE INDEX distribuicao_grupo_equipe_idx
  ON public.distribuicao (relatorio_id, grupo_equipe)
  WHERE grupo_equipe IS NOT NULL;

COMMENT ON COLUMN public.distribuicao.tipo_equipe IS 'Tipo de composição: viatura de quatro rodas ou equipe agrupada de motos.';
COMMENT ON COLUMN public.distribuicao.grupo_equipe IS 'Identificador compartilhado pelas motos pertencentes à mesma equipe RPM.';