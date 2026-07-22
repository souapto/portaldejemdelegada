
-- Adiciona controle de posse (fingerprint + RE responsável) para rascunhos e relatórios enviados
ALTER TABLE public.relatorio_rascunhos
  ADD COLUMN IF NOT EXISTS re_responsavel text,
  ADD COLUMN IF NOT EXISTS nome_responsavel text,
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS iniciado_em timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS historico_posses jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.relatorios
  ADD COLUMN IF NOT EXISTS re_responsavel text,
  ADD COLUMN IF NOT EXISTS nome_responsavel text,
  ADD COLUMN IF NOT EXISTS device_id text,
  ADD COLUMN IF NOT EXISTS historico_posses jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trocou_de_dispositivo boolean NOT NULL DEFAULT false;
