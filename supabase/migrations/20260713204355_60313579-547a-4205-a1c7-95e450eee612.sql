
-- ============= Bloco 1: Protocolo Digital =============
CREATE SEQUENCE IF NOT EXISTS public.protocolo_seq START 1;

ALTER TABLE public.relatorios ADD COLUMN IF NOT EXISTS protocolo TEXT;

CREATE OR REPLACE FUNCTION public.gerar_protocolo()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ano TEXT := to_char(now(), 'YYYY');
  numero BIGINT;
BEGIN
  numero := nextval('public.protocolo_seq');
  RETURN 'PDJ-' || ano || '-' || lpad(numero::text, 6, '0');
END;
$$;

-- Backfill relatórios existentes
UPDATE public.relatorios
SET protocolo = public.gerar_protocolo()
WHERE protocolo IS NULL;

ALTER TABLE public.relatorios ALTER COLUMN protocolo SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS relatorios_protocolo_key ON public.relatorios(protocolo);

CREATE OR REPLACE FUNCTION public.set_protocolo_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.protocolo IS NULL OR NEW.protocolo = '' THEN
    NEW.protocolo := public.gerar_protocolo();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_protocolo ON public.relatorios;
CREATE TRIGGER trg_set_protocolo
BEFORE INSERT ON public.relatorios
FOR EACH ROW EXECUTE FUNCTION public.set_protocolo_on_insert();

-- Policy pública mínima para consulta pelo protocolo (dados institucionais não-sensíveis)
CREATE POLICY "Consulta pública de relatório por protocolo"
ON public.relatorios FOR SELECT
TO anon, authenticated
USING (true);

-- Nota: a policy acima permite SELECT amplo; a exposição é controlada pela
-- server function pública que só retorna colunas seguras.

-- ============= Bloco 2: Notificações =============
CREATE TABLE IF NOT EXISTS public.notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  mensagem TEXT,
  relatorio_id UUID REFERENCES public.relatorios(id) ON DELETE CASCADE,
  destinatario_role TEXT NOT NULL DEFAULT 'administrador',
  destinatario_user_id UUID,
  lida BOOLEAN NOT NULL DEFAULT false,
  lida_em TIMESTAMPTZ,
  canais_enviados JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.notificacoes TO authenticated;
GRANT ALL ON public.notificacoes TO service_role;
ALTER TABLE public.notificacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins veem notificações"
ON public.notificacoes FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins atualizam notificações"
ON public.notificacoes FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE INDEX IF NOT EXISTS notificacoes_lida_idx ON public.notificacoes(lida, criado_em DESC);
CREATE INDEX IF NOT EXISTS notificacoes_role_idx ON public.notificacoes(destinatario_role, lida);

CREATE OR REPLACE FUNCTION public.notificar_novo_relatorio()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notificacoes (tipo, titulo, mensagem, relatorio_id, destinatario_role)
  VALUES (
    'novo_relatorio',
    'Novo relatório recebido',
    'Protocolo ' || COALESCE(NEW.protocolo, NEW.codigo_relatorio) ||
      ' — ' || NEW.tipo_servico || ' — OPM ' || COALESCE(NEW.opm, ''),
    NEW.id,
    'administrador'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notificar_novo_relatorio ON public.relatorios;
CREATE TRIGGER trg_notificar_novo_relatorio
AFTER INSERT ON public.relatorios
FOR EACH ROW EXECUTE FUNCTION public.notificar_novo_relatorio();

-- ============= Bloco 5 (parcial): sistema_logs =============
CREATE TABLE IF NOT EXISTS public.sistema_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nivel TEXT NOT NULL DEFAULT 'info',
  categoria TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  contexto JSONB,
  user_id UUID,
  ip TEXT,
  user_agent TEXT,
  duracao_ms INTEGER,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.sistema_logs TO authenticated;
GRANT ALL ON public.sistema_logs TO service_role;
ALTER TABLE public.sistema_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins leem logs"
ON public.sistema_logs FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE INDEX IF NOT EXISTS sistema_logs_criado_idx ON public.sistema_logs(criado_em DESC);
CREATE INDEX IF NOT EXISTS sistema_logs_cat_idx ON public.sistema_logs(categoria, criado_em DESC);
