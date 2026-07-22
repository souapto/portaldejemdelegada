
-- Tabela cpp_itens
CREATE TABLE public.cpp_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo text NOT NULL CHECK (grupo IN ('DEJEM','DELEGADA')),
  nome text NOT NULL,
  hora_inicio time NOT NULL,
  hora_fim time NOT NULL,
  pdf_path text NOT NULL,
  pdf_nome text,
  tamanho_bytes bigint,
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cpp_itens_grupo_idx ON public.cpp_itens (grupo, nome);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cpp_itens TO authenticated;
GRANT ALL ON public.cpp_itens TO service_role;

ALTER TABLE public.cpp_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins podem ler CPP" ON public.cpp_itens
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem inserir CPP" ON public.cpp_itens
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem atualizar CPP" ON public.cpp_itens
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem excluir CPP" ON public.cpp_itens
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE TRIGGER cpp_itens_atualizado_em
  BEFORE UPDATE ON public.cpp_itens
  FOR EACH ROW EXECUTE FUNCTION public.tocar_rascunho_atualizado_em();

-- Políticas do bucket cpp_pdfs (privado): apenas administradores
CREATE POLICY "Admins podem ler arquivos CPP" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'cpp_pdfs' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem enviar arquivos CPP" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cpp_pdfs' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem atualizar arquivos CPP" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'cpp_pdfs' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem excluir arquivos CPP" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'cpp_pdfs' AND public.has_role(auth.uid(), 'administrador'::app_role));
