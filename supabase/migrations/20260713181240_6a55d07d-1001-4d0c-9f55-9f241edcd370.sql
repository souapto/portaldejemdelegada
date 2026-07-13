
-- Enum de perfis
CREATE TYPE public.app_role AS ENUM ('usuario', 'administrador');

-- Tabela profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT '',
  re TEXT NOT NULL DEFAULT '',
  posto_graduacao TEXT NOT NULL DEFAULT '',
  perfil public.app_role NOT NULL DEFAULT 'usuario',
  unidade TEXT NOT NULL DEFAULT '',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Tabela user_roles
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- has_role security-definer function
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

-- Policies profiles
CREATE POLICY "Usuários veem o próprio perfil"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'administrador'));

CREATE POLICY "Usuários atualizam o próprio perfil"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Usuários inserem o próprio perfil"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Policies user_roles
CREATE POLICY "Ver próprios papéis ou admin vê todos"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'administrador'));

CREATE POLICY "Somente admin gerencia papéis"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'));

-- Sequence + função de código de relatório
CREATE SEQUENCE public.relatorio_codigo_seq;

CREATE OR REPLACE FUNCTION public.gerar_codigo_relatorio()
RETURNS TEXT
LANGUAGE SQL
VOLATILE
AS $$
  SELECT 'REL-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.relatorio_codigo_seq')::text, 6, '0');
$$;

-- Tabela relatorios
CREATE TABLE public.relatorios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_relatorio TEXT NOT NULL UNIQUE DEFAULT public.gerar_codigo_relatorio(),
  numero_escala TEXT,
  opm TEXT,
  livro_id TEXT,
  protocolo TEXT,
  data_servico DATE,
  hora_inicio TIME,
  hora_termino TIME,
  oficiais INTEGER DEFAULT 0,
  pracas INTEGER DEFAULT 0,
  total_efetivo INTEGER DEFAULT 0,
  viaturas_4_rodas INTEGER DEFAULT 0,
  viaturas_2_rodas INTEGER DEFAULT 0,
  historico TEXT,
  observacoes TEXT,
  mapa_forca TEXT,
  protocolo_resultado TEXT,
  usuario_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.relatorios TO authenticated;
GRANT ALL ON public.relatorios TO service_role;
ALTER TABLE public.relatorios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Dono vê próprios relatórios; admin vê todos"
  ON public.relatorios FOR SELECT
  TO authenticated
  USING (usuario_id = auth.uid() OR public.has_role(auth.uid(), 'administrador'));

CREATE POLICY "Dono insere próprio relatório"
  ON public.relatorios FOR INSERT
  TO authenticated
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "Dono atualiza próprio relatório"
  ON public.relatorios FOR UPDATE
  TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY "Dono apaga próprio relatório"
  ON public.relatorios FOR DELETE
  TO authenticated
  USING (usuario_id = auth.uid());

-- Tabela equipe
CREATE TABLE public.equipe (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  relatorio_id UUID NOT NULL REFERENCES public.relatorios(id) ON DELETE CASCADE,
  posto_graduacao TEXT,
  re TEXT,
  nome TEXT,
  telefone TEXT
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipe TO authenticated;
GRANT ALL ON public.equipe TO service_role;
ALTER TABLE public.equipe ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ver equipe do próprio relatório ou admin"
  ON public.equipe FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = equipe.relatorio_id
      AND (r.usuario_id = auth.uid() OR public.has_role(auth.uid(),'administrador'))
  ));
CREATE POLICY "Gerenciar equipe do próprio relatório"
  ON public.equipe FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = equipe.relatorio_id AND r.usuario_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = equipe.relatorio_id AND r.usuario_id = auth.uid()
  ));

-- Tabela distribuicao
CREATE TABLE public.distribuicao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  relatorio_id UUID NOT NULL REFERENCES public.relatorios(id) ON DELETE CASCADE,
  viatura TEXT,
  equipe TEXT,
  local TEXT
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.distribuicao TO authenticated;
GRANT ALL ON public.distribuicao TO service_role;
ALTER TABLE public.distribuicao ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ver distribuição do próprio relatório ou admin"
  ON public.distribuicao FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = distribuicao.relatorio_id
      AND (r.usuario_id = auth.uid() OR public.has_role(auth.uid(),'administrador'))
  ));
CREATE POLICY "Gerenciar distribuição do próprio relatório"
  ON public.distribuicao FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = distribuicao.relatorio_id AND r.usuario_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = distribuicao.relatorio_id AND r.usuario_id = auth.uid()
  ));

-- Tabela anexos
CREATE TABLE public.anexos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  relatorio_id UUID NOT NULL REFERENCES public.relatorios(id) ON DELETE CASCADE,
  tipo_arquivo TEXT NOT NULL,
  caminho_storage TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.anexos TO authenticated;
GRANT ALL ON public.anexos TO service_role;
ALTER TABLE public.anexos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ver anexos do próprio relatório ou admin"
  ON public.anexos FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = anexos.relatorio_id
      AND (r.usuario_id = auth.uid() OR public.has_role(auth.uid(),'administrador'))
  ));
CREATE POLICY "Gerenciar anexos do próprio relatório"
  ON public.anexos FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = anexos.relatorio_id AND r.usuario_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = anexos.relatorio_id AND r.usuario_id = auth.uid()
  ));

-- Trigger de novo usuário
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, re, posto_graduacao, unidade, perfil)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', ''),
    COALESCE(NEW.raw_user_meta_data->>'re', ''),
    COALESCE(NEW.raw_user_meta_data->>'posto_graduacao', ''),
    COALESCE(NEW.raw_user_meta_data->>'unidade', ''),
    'usuario'
  );
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'usuario');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
