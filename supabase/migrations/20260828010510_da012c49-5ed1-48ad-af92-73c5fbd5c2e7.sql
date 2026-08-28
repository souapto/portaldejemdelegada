-- ============ FASE 1: base de unidades ============

-- configuracao_unidade passa a suportar várias linhas (uma por batalhão)
CREATE SEQUENCE IF NOT EXISTS public.configuracao_unidade_id_seq;
SELECT setval('public.configuracao_unidade_id_seq', GREATEST((SELECT COALESCE(max(id),1) FROM public.configuracao_unidade), 1));
ALTER TABLE public.configuracao_unidade
  ALTER COLUMN id SET DEFAULT nextval('public.configuracao_unidade_id_seq');
ALTER SEQUENCE public.configuracao_unidade_id_seq OWNED BY public.configuracao_unidade.id;

ALTER TABLE public.configuracao_unidade
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS ativo boolean NOT NULL DEFAULT true;

UPDATE public.configuracao_unidade SET slug = 'unidade-' || id::text WHERE slug IS NULL;
ALTER TABLE public.configuracao_unidade ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS configuracao_unidade_slug_key ON public.configuracao_unidade (slug);

-- super administradores (visão consolidada) — tabela separada, nunca em profiles
CREATE TABLE IF NOT EXISTS public.super_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  criado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.super_admins TO authenticated;
GRANT ALL ON public.super_admins TO service_role;
ALTER TABLE public.super_admins ENABLE ROW LEVEL SECURITY;

-- coluna unidade_id nas tabelas operacionais (default 1 = unidade existente)
ALTER TABLE public.relatorios          ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.escalas             ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.escala_grupos       ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.dejem_subtipos      ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.cpp_locais          ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.cpp_itens           ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.profiles            ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.notificacoes        ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.relatorio_rascunhos ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.admin_auditoria     ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);
ALTER TABLE public.escalas_parse_log   ADD COLUMN IF NOT EXISTS unidade_id integer NOT NULL DEFAULT 1 REFERENCES public.configuracao_unidade(id);

CREATE INDEX IF NOT EXISTS idx_relatorios_unidade ON public.relatorios (unidade_id);
CREATE INDEX IF NOT EXISTS idx_escalas_unidade ON public.escalas (unidade_id);
CREATE INDEX IF NOT EXISTS idx_cpp_locais_unidade ON public.cpp_locais (unidade_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_unidade ON public.notificacoes (unidade_id);

-- ============ FASE 2: helpers de isolamento ============

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.super_admins WHERE user_id = _user_id);
$$;

CREATE OR REPLACE FUNCTION public.unidade_do_usuario(_user_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT unidade_id FROM public.profiles WHERE id = _user_id;
$$;

-- true quando o usuário pode operar sobre a unidade informada
CREATE OR REPLACE FUNCTION public.pode_unidade(_unidade_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid())
      OR _unidade_id = public.unidade_do_usuario(auth.uid());
$$;

-- admin da unidade (ou super admin)
CREATE OR REPLACE FUNCTION public.admin_da_unidade(_unidade_id integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid())
      OR (public.has_role(auth.uid(), 'administrador'::app_role)
          AND _unidade_id = public.unidade_do_usuario(auth.uid()));
$$;

CREATE POLICY "Super admins veem a lista" ON public.super_admins
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()) OR user_id = auth.uid());

-- ============ FASE 2: políticas por unidade ============

-- relatorios
DROP POLICY IF EXISTS "Dono vê próprios relatórios; admin vê todos" ON public.relatorios;
CREATE POLICY "Dono vê próprios relatórios; admin vê os da unidade" ON public.relatorios
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid() OR public.admin_da_unidade(unidade_id));

-- escalas
DROP POLICY IF EXISTS "Admins podem gerenciar escalas" ON public.escalas;
CREATE POLICY "Admins gerenciam escalas da unidade" ON public.escalas
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- escala_grupos
DROP POLICY IF EXISTS "Admin gerencia grupos de escalas" ON public.escala_grupos;
DROP POLICY IF EXISTS "Autenticados leem grupos ativos" ON public.escala_grupos;
CREATE POLICY "Admin gerencia grupos da unidade" ON public.escala_grupos
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));
CREATE POLICY "Autenticados leem grupos ativos" ON public.escala_grupos
  FOR SELECT TO authenticated
  USING (ativo = true OR public.admin_da_unidade(unidade_id));

-- dejem_subtipos
DROP POLICY IF EXISTS "Admin gerencia subtipos" ON public.dejem_subtipos;
CREATE POLICY "Admin gerencia subtipos da unidade" ON public.dejem_subtipos
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- cpp_locais
DROP POLICY IF EXISTS "Admin atualiza locais" ON public.cpp_locais;
DROP POLICY IF EXISTS "Admin exclui locais" ON public.cpp_locais;
DROP POLICY IF EXISTS "Admin insere locais" ON public.cpp_locais;
DROP POLICY IF EXISTS "Admin vê todos os locais" ON public.cpp_locais;
CREATE POLICY "Admin gerencia locais da unidade" ON public.cpp_locais
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- cpp_itens
DROP POLICY IF EXISTS "Admins podem atualizar CPP" ON public.cpp_itens;
DROP POLICY IF EXISTS "Admins podem excluir CPP" ON public.cpp_itens;
DROP POLICY IF EXISTS "Admins podem inserir CPP" ON public.cpp_itens;
DROP POLICY IF EXISTS "Admins podem ler CPP" ON public.cpp_itens;
CREATE POLICY "Admins gerenciam CPP da unidade" ON public.cpp_itens
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- notificacoes
DROP POLICY IF EXISTS "Admins veem notificações" ON public.notificacoes;
DROP POLICY IF EXISTS "Admins atualizam notificações" ON public.notificacoes;
CREATE POLICY "Admins veem notificações da unidade" ON public.notificacoes
  FOR SELECT TO authenticated USING (public.admin_da_unidade(unidade_id));
CREATE POLICY "Admins atualizam notificações da unidade" ON public.notificacoes
  FOR UPDATE TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- escalas_parse_log
DROP POLICY IF EXISTS "Admins podem ler logs de parse" ON public.escalas_parse_log;
DROP POLICY IF EXISTS "Admins podem marcar logs como revisados" ON public.escalas_parse_log;
CREATE POLICY "Admins leem logs de parse da unidade" ON public.escalas_parse_log
  FOR SELECT TO authenticated USING (public.admin_da_unidade(unidade_id));
CREATE POLICY "Admins revisam logs de parse da unidade" ON public.escalas_parse_log
  FOR UPDATE TO authenticated
  USING (public.admin_da_unidade(unidade_id))
  WITH CHECK (public.admin_da_unidade(unidade_id));

-- admin_auditoria
DROP POLICY IF EXISTS "Administradores podem ler auditoria" ON public.admin_auditoria;
CREATE POLICY "Administradores leem auditoria da unidade" ON public.admin_auditoria
  FOR SELECT TO authenticated USING (public.admin_da_unidade(unidade_id));

-- profiles
DROP POLICY IF EXISTS "Usuários veem o próprio perfil" ON public.profiles;
CREATE POLICY "Usuários veem o próprio perfil ou admin da unidade" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.admin_da_unidade(unidade_id));

-- configuracao_unidade: leitura pública permanece; escrita restrita à própria unidade
DROP POLICY IF EXISTS "Identidade: escrita restrita a administradores" ON public.configuracao_unidade;
CREATE POLICY "Identidade: admin edita a própria unidade" ON public.configuracao_unidade
  FOR ALL TO authenticated
  USING (public.admin_da_unidade(id))
  WITH CHECK (public.admin_da_unidade(id));
