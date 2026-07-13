
-- Tabela de auditoria do painel administrativo
CREATE TABLE public.admin_auditoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  acao text NOT NULL,
  relatorio_id uuid REFERENCES public.relatorios(id) ON DELETE SET NULL,
  metadata jsonb,
  ip text,
  user_agent text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.admin_auditoria TO authenticated;
GRANT ALL ON public.admin_auditoria TO service_role;

ALTER TABLE public.admin_auditoria ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Administradores podem ler auditoria"
  ON public.admin_auditoria FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::public.app_role));

CREATE INDEX idx_admin_auditoria_criado_em ON public.admin_auditoria (criado_em DESC);
CREATE INDEX idx_admin_auditoria_admin ON public.admin_auditoria (admin_id, criado_em DESC);
CREATE INDEX idx_admin_auditoria_relatorio ON public.admin_auditoria (relatorio_id);
