ALTER TABLE public.dejem_subtipos DROP CONSTRAINT IF EXISTS dejem_subtipos_nome_key;
ALTER TABLE public.dejem_subtipos ADD CONSTRAINT dejem_subtipos_unidade_nome_key UNIQUE (unidade_id, nome);
ALTER TABLE public.escala_grupos DROP CONSTRAINT IF EXISTS escala_grupos_nome_key;
ALTER TABLE public.escala_grupos ADD CONSTRAINT escala_grupos_unidade_nome_key UNIQUE (unidade_id, nome);
ALTER TABLE public.cpp_locais DROP CONSTRAINT IF EXISTS cpp_locais_grupo_nome_key;
ALTER TABLE public.cpp_locais ADD CONSTRAINT cpp_locais_unidade_grupo_nome_key UNIQUE (unidade_id, grupo, nome);
ALTER TABLE public.relatorio_rascunhos DROP CONSTRAINT relatorio_rascunhos_pkey;
ALTER TABLE public.relatorio_rascunhos ADD PRIMARY KEY (unidade_id, numero_escala);
REVOKE ALL ON public.relatorio_rascunhos FROM anon, authenticated;
GRANT ALL ON public.relatorio_rascunhos TO service_role;
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
DROP POLICY IF EXISTS "Somente admin gerencia papéis" ON public.user_roles;
DROP POLICY IF EXISTS "Ver próprios papéis ou admin vê todos" ON public.user_roles;
CREATE POLICY "Papeis visiveis apenas ao titular ou admin da unidade" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = user_roles.user_id AND public.admin_da_unidade(p.unidade_id)));
REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (nome, re, posto_graduacao, unidade) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
DROP POLICY IF EXISTS "Admins leem logs" ON public.sistema_logs;
CREATE POLICY "Somente superadmin le logs globais" ON public.sistema_logs FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));
CREATE OR REPLACE FUNCTION public.admin_arquivo_da_unidade(_bucket text, _path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT public.is_super_admin(auth.uid()) OR
 (_bucket = 'escalas' AND EXISTS (SELECT 1 FROM public.escalas e WHERE e.storage_path = _path AND public.admin_da_unidade(e.unidade_id))) OR
 (_bucket = 'cpp_pdfs' AND EXISTS (SELECT 1 FROM public.cpp_itens c WHERE c.pdf_path = _path AND public.admin_da_unidade(c.unidade_id))) OR
 (_bucket IN ('relatorios_pdf','escalas_assinadas') AND EXISTS (SELECT 1 FROM public.relatorios r LEFT JOIN public.anexos a ON a.relatorio_id = r.id WHERE public.admin_da_unidade(r.unidade_id) AND (( _bucket = 'relatorios_pdf' AND (r.pdf_atual_path = _path OR r.codigo_relatorio || '.pdf' = _path)) OR (a.caminho_storage = _path AND ((_bucket = 'relatorios_pdf' AND a.tipo_arquivo = 'relatorio_pdf') OR (_bucket = 'escalas_assinadas' AND a.tipo_arquivo = 'escala_assinada'))))));
$$;
REVOKE ALL ON FUNCTION public.admin_arquivo_da_unidade(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_arquivo_da_unidade(text,text) TO authenticated, service_role;
DROP POLICY IF EXISTS "Admins podem atualizar arquivos CPP" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem enviar arquivos CPP" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem excluir arquivos CPP" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem ler arquivos CPP" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem atualizar escalas no storage" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem enviar escalas no storage" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem excluir escalas no storage" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem ver escalas no storage" ON storage.objects;
DROP POLICY IF EXISTS "Branding: escrita apenas por administradores" ON storage.objects;
CREATE POLICY "Admin le arquivos da unidade" ON storage.objects FOR SELECT TO authenticated USING (bucket_id IN ('escalas','cpp_pdfs') AND (public.admin_arquivo_da_unidade(bucket_id,name) OR (public.has_role(auth.uid(),'administrador') AND (storage.foldername(name))[1] = auth.uid()::text)));
CREATE POLICY "Admin envia arquivos no proprio prefixo" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('escalas','cpp_pdfs') AND public.has_role(auth.uid(),'administrador') AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Admin exclui arquivos da unidade" ON storage.objects FOR DELETE TO authenticated USING (bucket_id IN ('escalas','cpp_pdfs') AND (public.admin_arquivo_da_unidade(bucket_id,name) OR (public.has_role(auth.uid(),'administrador') AND (storage.foldername(name))[1] = auth.uid()::text)));
DROP POLICY IF EXISTS "Usuário lê próprios arquivos DJEM" ON storage.objects;
CREATE POLICY "Leitura de PDFs por titular ou admin da unidade" ON storage.objects FOR SELECT TO authenticated USING (bucket_id IN ('relatorios_pdf','escalas_assinadas') AND ((storage.foldername(name))[1] = auth.uid()::text OR public.admin_arquivo_da_unidade(bucket_id,name)));
CREATE OR REPLACE FUNCTION public.validar_grupo_escala_unidade() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF NEW.grupo_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.escala_grupos g WHERE g.id = NEW.grupo_id AND g.unidade_id = NEW.unidade_id) THEN RAISE EXCEPTION 'Grupo de escala pertence a outra unidade'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validar_grupo_escala_unidade BEFORE INSERT OR UPDATE OF grupo_id, unidade_id ON public.escalas FOR EACH ROW EXECUTE FUNCTION public.validar_grupo_escala_unidade();
CREATE OR REPLACE FUNCTION public.admin_limpar_logs_antigos(_dias integer DEFAULT 180) RETURNS TABLE(tabela text, removidos bigint) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE _corte timestamptz := now() - make_interval(days => GREATEST(_dias,30)); _n1 bigint; _n2 bigint := 0; _n3 bigint; _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid()); BEGIN IF NOT public.has_role(auth.uid(),'administrador') AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF; DELETE FROM public.admin_auditoria WHERE criado_em < _corte AND (_s OR unidade_id = _u); GET DIAGNOSTICS _n1 = ROW_COUNT; IF _s THEN DELETE FROM public.sistema_logs WHERE criado_em < _corte; GET DIAGNOSTICS _n2 = ROW_COUNT; END IF; DELETE FROM public.notificacoes WHERE lida = true AND criado_em < _corte AND (_s OR unidade_id = _u); GET DIAGNOSTICS _n3 = ROW_COUNT; RETURN QUERY VALUES ('admin_auditoria',_n1),('sistema_logs',_n2),('notificacoes',_n3); END $$;