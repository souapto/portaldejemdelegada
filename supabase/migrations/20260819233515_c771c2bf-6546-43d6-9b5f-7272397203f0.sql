CREATE TABLE public.configuracao_unidade (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nome_portal text NOT NULL DEFAULT 'Portal DEJEM/Delegada',
  nome_unidade_curto text NOT NULL DEFAULT '7º BC',
  nome_unidade_longo text NOT NULL DEFAULT '7º Batalhão de Polícia Militar do Interior',
  subtitulo text NOT NULL DEFAULT 'Sistema de Relatórios de Serviço',
  descricao text NOT NULL DEFAULT 'Sistema institucional para preenchimento e consulta de relatórios de serviço da DEJEM e da Atividade Delegada.',
  logo_url text,
  favicon_url text,
  cor_principal text NOT NULL DEFAULT '#3b82f6',
  rodape text NOT NULL DEFAULT '7º Batalhão de Polícia Militar do Interior',
  email_contato text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.configuracao_unidade TO anon;
GRANT SELECT ON public.configuracao_unidade TO authenticated;
GRANT ALL ON public.configuracao_unidade TO service_role;

ALTER TABLE public.configuracao_unidade ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Identidade pública: leitura livre"
  ON public.configuracao_unidade
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Identidade: escrita restrita a administradores"
  ON public.configuracao_unidade
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

INSERT INTO public.configuracao_unidade (
  id,
  nome_portal,
  nome_unidade_curto,
  nome_unidade_longo,
  subtitulo,
  descricao,
  cor_principal,
  rodape
)
VALUES (
  1,
  'Portal DEJEM/Delegada',
  '7º BC',
  '7º Batalhão de Polícia Militar do Interior',
  'Sistema de Relatórios de Serviço',
  'Sistema institucional para preenchimento e consulta de relatórios de serviço da DEJEM e da Atividade Delegada.',
  '#3b82f6',
  '7º Batalhão de Polícia Militar do Interior'
)
ON CONFLICT (id) DO NOTHING;