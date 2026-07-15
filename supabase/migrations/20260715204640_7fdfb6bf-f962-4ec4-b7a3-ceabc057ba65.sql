ALTER TABLE public.equipe ADD COLUMN IF NOT EXISTS ausente boolean NOT NULL DEFAULT false;
ALTER TABLE public.relatorios ADD COLUMN IF NOT EXISTS processo_sei text;